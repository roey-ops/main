export class InMemoryRedis {
  constructor() {
    this.strings = new Map();
    this.hashes = new Map();
    this.zsets = new Map();
    this.expiry = new Map();
  }

  async ping() {
    return 'PONG';
  }

  async quit() {
    return 'OK';
  }

  async get(key) {
    this.#touch(key);
    return this.strings.get(key) ?? null;
  }

  async incr(key) {
    this.#touch(key);
    const next = Number(this.strings.get(key) || '0') + 1;
    this.strings.set(key, String(next));
    return next;
  }

  async expire(key, seconds) {
    this.expiry.set(key, Date.now() + Number(seconds) * 1000);
    return 1;
  }

  async pExpire(key, ms) {
    this.expiry.set(key, Date.now() + Number(ms));
    return 1;
  }

  async hSet(key, valueOrField, maybeValue) {
    this.#touch(key);
    let hash = this.hashes.get(key);
    if (!hash) {
      hash = new Map();
      this.hashes.set(key, hash);
    }

    if (typeof valueOrField === 'object' && valueOrField !== null) {
      Object.entries(valueOrField).forEach(([field, value]) => hash.set(field, String(value)));
      return Object.keys(valueOrField).length;
    }

    hash.set(String(valueOrField), String(maybeValue));
    return 1;
  }

  async hGet(key, field) {
    this.#touch(key);
    return this.hashes.get(key)?.get(String(field)) ?? null;
  }

  async hGetAll(key) {
    this.#touch(key);
    const hash = this.hashes.get(key);
    if (!hash) {
      return {};
    }
    return Object.fromEntries(hash.entries());
  }

  async hIncrBy(key, field, increment) {
    const current = Number((await this.hGet(key, field)) || '0');
    const next = current + Number(increment);
    await this.hSet(key, field, String(next));
    return next;
  }

  async zAdd(key, entries) {
    this.#touch(key);
    let zset = this.zsets.get(key);
    if (!zset) {
      zset = [];
      this.zsets.set(key, zset);
    }
    for (const entry of entries) {
      zset.push({ score: Number(entry.score), value: String(entry.value) });
    }
    return entries.length;
  }

  async zRemRangeByScore(key, min, max) {
    this.#touch(key);
    const zset = this.zsets.get(key) || [];
    const minScore = Number(min);
    const maxScore = Number(max);
    const before = zset.length;
    const filtered = zset.filter((e) => e.score < minScore || e.score > maxScore);
    this.zsets.set(key, filtered);
    return before - filtered.length;
  }

  async zCard(key) {
    this.#touch(key);
    return (this.zsets.get(key) || []).length;
  }

  async eval(_script, { keys, arguments: args }) {
    const key = keys[0];
    const nowMs = Number(args[0]);
    const capacity = Number(args[1]);
    const refillPerSec = Number(args[2]);
    const requested = Number(args[3]);

    const tokensRaw = await this.hGet(key, 'tokens');
    const tsRaw = await this.hGet(key, 'ts');
    let tokens = tokensRaw === null ? capacity : Number(tokensRaw);
    let ts = tsRaw === null ? nowMs : Number(tsRaw);

    const elapsedMs = Math.max(0, nowMs - ts);
    const refill = (elapsedMs / 1000) * refillPerSec;
    tokens = Math.min(capacity, tokens + refill);

    let allowed = 0;
    if (tokens >= requested) {
      tokens -= requested;
      allowed = 1;
    }

    await this.hSet(key, { tokens: String(tokens), ts: String(nowMs) });
    await this.pExpire(key, 120000);
    return [allowed, tokens];
  }

  #touch(key) {
    const expiresAt = this.expiry.get(key);
    if (expiresAt && expiresAt <= Date.now()) {
      this.expiry.delete(key);
      this.strings.delete(key);
      this.hashes.delete(key);
      this.zsets.delete(key);
    }
  }
}
