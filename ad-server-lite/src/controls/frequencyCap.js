export async function canServeByFrequency(redis, userKey, placementId, maxImpressions, windowSeconds) {
  const key = `freq:${placementId}:${userKey}`;
  const current = Number(await redis.get(key) || '0');
  return current < maxImpressions;
}

export async function recordImpression(redis, userKey, placementId, windowSeconds) {
  const key = `freq:${placementId}:${userKey}`;
  const current = await redis.incr(key);
  if (current === 1) {
    await redis.expire(key, Number(windowSeconds));
  }
}
