const LUA_BUCKET = `
local key = KEYS[1]
local now_ms = tonumber(ARGV[1])
local capacity = tonumber(ARGV[2])
local refill_per_sec = tonumber(ARGV[3])
local requested = tonumber(ARGV[4])

local data = redis.call('HMGET', key, 'tokens', 'ts')
local tokens = tonumber(data[1])
local ts = tonumber(data[2])

if tokens == nil then
  tokens = capacity
  ts = now_ms
end

local elapsed_ms = math.max(0, now_ms - ts)
local refill = (elapsed_ms / 1000.0) * refill_per_sec
tokens = math.min(capacity, tokens + refill)

local allowed = 0
if tokens >= requested then
  tokens = tokens - requested
  allowed = 1
end

redis.call('HMSET', key, 'tokens', tokens, 'ts', now_ms)
redis.call('PEXPIRE', key, 120000)

return {allowed, tokens}
`;

export async function takeToken(redis, key, limiter, nowMs = Date.now(), requested = 1) {
  const capacity = Number(limiter.burst);
  const refillPerSec = Number(limiter.refill_per_sec);

  const [allowed, tokensLeft] = await redis.eval(LUA_BUCKET, {
    keys: [key],
    arguments: [String(nowMs), String(capacity), String(refillPerSec), String(requested)],
  });

  return {
    allowed: Number(allowed) === 1,
    tokensLeft: Number(tokensLeft),
  };
}
