import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.js';
import { createRedis } from './controls/redis.js';
import { ConcurrencyManager } from './controls/concurrency.js';
import { renderMetrics, metricsContentType } from './metrics.js';
import { vastRoutes } from './router/vast.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const host = process.env.HOST || '0.0.0.0';
const port = Number(process.env.PORT || 3000);
const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
const configPath = process.env.CONFIG_PATH || path.join(__dirname, '../config/config.yaml');

let config = loadConfig(configPath);

const perDemandConcurrency = Object.fromEntries(
  config.demand_endpoints.map((d) => [d.id, Number(d.max_concurrent || 10)]),
);
const concurrency = new ConcurrencyManager(
  Number(config.global_controls.max_concurrent_fetches),
  perDemandConcurrency,
);

const app = Fastify({
  logger: {
    level: process.env.LOG_LEVEL || 'info',
  },
});

await app.register(cookie);
const redis = await createRedis(redisUrl);

app.get('/health', async () => {
  let redisOk = false;
  try {
    await redis.ping();
    redisOk = true;
  } catch {
    redisOk = false;
  }

  return {
    status: redisOk ? 'ok' : 'degraded',
    redis: redisOk ? 'ok' : 'down',
  };
});

app.get('/metrics', async (_request, reply) => {
  reply.header('Content-Type', metricsContentType());
  return reply.send(await renderMetrics());
});

app.post('/admin/reload-config', async (request, reply) => {
  const expectedToken = process.env.ADMIN_TOKEN;
  if (!expectedToken) {
    return reply.code(503).send({ error: 'admin reload disabled (ADMIN_TOKEN not set)' });
  }

  const token = String(request.headers['x-admin-token'] || '');
  if (token !== expectedToken) {
    return reply.code(401).send({ error: 'unauthorized' });
  }

  try {
    config = loadConfig(config.configPath);
    return reply.send({ ok: true });
  } catch (error) {
    app.log.error({ err: error.message }, 'reload_config_failed');
    return reply.code(500).send({ error: 'reload failed' });
  }
});

await app.register(vastRoutes, {
  getConfig: () => config,
  redis,
  concurrency,
});

app.addHook('onClose', async () => {
  await redis.quit();
});

await app.listen({ host, port });
