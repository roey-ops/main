import { takeToken } from './tokenBucket.js';

const WINDOW_MS = 60_000;

export async function canAttemptDemand(redis, demand, now = Date.now()) {
  const demandId = demand.id;

  const breaker = await getCircuitState(redis, demandId, now, demand.cb_controls);
  if (!breaker.allowed) {
    return { allowed: false, reason: breaker.reason };
  }

  const qpsKey = `demand:qps:${demandId}`;
  const qps = await takeToken(redis, qpsKey, demand.qps_limit, now, 1);
  if (!qps.allowed) {
    return { allowed: false, reason: 'qps_limited' };
  }

  const dailyKey = `demand:daily:${demandId}:${utcDateKey(now)}`;
  const todayCount = await redis.incr(dailyKey);
  if (todayCount === 1) {
    await redis.expire(dailyKey, 172800);
  }
  if (todayCount > Number(demand.daily_cap)) {
    return { allowed: false, reason: 'daily_cap_exceeded' };
  }

  return { allowed: true, breakerHalfOpen: breaker.halfOpenProbe };
}

export async function recordDemandSuccess(redis, demandId) {
  const stateKey = breakerStateKey(demandId);
  await redis.hSet(stateKey, {
    state: 'closed',
    opened_at: '0',
    half_open_probes: '0',
  });
}

export async function recordDemandFailure(redis, demandId, now = Date.now(), controls = null) {
  const failuresKey = breakerFailuresKey(demandId);
  await redis.zAdd(failuresKey, [{ score: now, value: `${now}-${Math.random().toString(16).slice(2)}` }]);
  await redis.zRemRangeByScore(failuresKey, 0, now - WINDOW_MS);
  await redis.expire(failuresKey, 180);

  const failures = await redis.zCard(failuresKey);
  const threshold = Number(controls?.failure_threshold || process.env.CB_FAILURE_THRESHOLD || 5);
  if (failures >= threshold) {
    const stateKey = breakerStateKey(demandId);
    await redis.hSet(stateKey, {
      state: 'open',
      opened_at: String(now),
      half_open_probes: '0',
    });
    await redis.expire(stateKey, 180);
  }
}

async function getCircuitState(redis, demandId, now, controls) {
  const stateKey = breakerStateKey(demandId);
  const state = await redis.hGetAll(stateKey);

  const currentState = state.state || 'closed';
  if (currentState === 'closed') {
    return { allowed: true, halfOpenProbe: false };
  }

  const cooldownMs = Number(controls?.cooldown_ms || process.env.CB_COOLDOWN_MS || 20_000);
  const maxHalfOpenProbes = Number(
    controls?.half_open_probes || process.env.CB_HALF_OPEN_PROBES || 1,
  );

  if (currentState === 'open') {
    const openedAt = Number(state.opened_at || '0');
    if (now - openedAt < cooldownMs) {
      return { allowed: false, reason: 'circuit_open' };
    }

    await redis.hSet(stateKey, {
      state: 'half_open',
      half_open_probes: '0',
    });
  }

  const probes = Number((await redis.hGet(stateKey, 'half_open_probes')) || '0');
  if (probes >= maxHalfOpenProbes) {
    return { allowed: false, reason: 'circuit_half_open_limited' };
  }

  await redis.hIncrBy(stateKey, 'half_open_probes', 1);
  await redis.expire(stateKey, 180);
  return { allowed: true, halfOpenProbe: true };
}

function breakerStateKey(demandId) {
  return `cb:state:${demandId}`;
}

function breakerFailuresKey(demandId) {
  return `cb:failures:${demandId}`;
}

function utcDateKey(ts) {
  return new Date(ts).toISOString().slice(0, 10);
}
