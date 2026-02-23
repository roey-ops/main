import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import cors from '@fastify/cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.js';
import { createRedis } from './controls/redis.js';
import { renderMetrics, metricsContentType } from './metrics.js';
import { vastRoutes } from './router/vast.js';
import { AdminStore } from './admin/store.js';
import { adminRoutes } from './admin/routes.js';
import { buildRuntime, createRuntimeState, swapRuntime } from './runtime.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function buildApp(options = {}) {
  const host = options.host || process.env.HOST || '0.0.0.0';
  const port = Number(options.port || process.env.PORT || 3000);
  const redisUrl = options.redisUrl || process.env.REDIS_URL || 'redis://127.0.0.1:6379';
  const configPath =
    options.configPath || process.env.CONFIG_PATH || path.join(__dirname, '../config/config.yaml');
  const dbPath = options.dbPath || process.env.DB_PATH || path.join(__dirname, '../data/admin.db');
  const migrationPath =
    options.migrationPath || path.join(__dirname, '../migrations/001_init.sql');

  const bootstrapConfig = loadConfig(configPath);
  const store = new AdminStore({ dbPath, seedConfigPath: configPath, migrationPath });
  store.init();

  const initialRuntime = buildRuntime(store.exportConfig());
  const runtimeState = createRuntimeState(initialRuntime);

  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL || 'info',
    },
  });

  await app.register(cookie);
  await app.register(cors, {
    origin: true,
  });
  const redis = await createRedis(redisUrl);

  app.decorate('runtimeState', runtimeState);
  app.decorate('store', store);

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
      const cfg = loadConfig(bootstrapConfig.configPath);
      const runtime = buildRuntime(cfg);
      swapRuntime(runtimeState, runtime);
      return reply.send({ ok: true, version: runtimeState.version });
    } catch (error) {
      app.log.error({ err: error.message }, 'reload_config_failed');
      return reply.code(500).send({ error: 'reload failed' });
    }
  });

  await app.register(vastRoutes, {
    getRuntime: () => runtimeState.runtime,
    redis,
  });

  await app.register(adminRoutes, {
    store,
    runtimeState,
  });

  const adminUiDist = options.adminUiDist || process.env.ADMIN_UI_DIST;
  if (adminUiDist && fs.existsSync(adminUiDist)) {
    await app.register(fastifyStatic, {
      root: adminUiDist,
      prefix: '/admin-ui/',
    });

    app.get('/admin-ui', async (_req, reply) => reply.redirect('/admin-ui/'));
  }

  app.addHook('onClose', async () => {
    await redis.quit();
    store.close();
  });

  app.decorate('start', async () => app.listen({ host, port }));
  return app;
}
