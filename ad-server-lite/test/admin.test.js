import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { buildApp } from '../src/app.js';

const configPath = path.resolve('/Users/roeyharari/Documents/New project/ad-server-lite/config/config.yaml');
const migrationPath = path.resolve('/Users/roeyharari/Documents/New project/ad-server-lite/migrations/001_init.sql');

function authHeader() {
  return { authorization: 'Bearer test-token' };
}

test('admin auth guard blocks unauthorized access', async () => {
  process.env.ADMIN_TOKEN = 'test-token';
  const dbPath = path.join(os.tmpdir(), `ad-router-auth-${Date.now()}.db`);
  const app = await buildApp({
    redisUrl: 'memory://local',
    dbPath,
    configPath,
    migrationPath,
  });

  const res = await app.inject({ method: 'GET', url: '/admin/placements' });
  assert.equal(res.statusCode, 401);

  await app.close();
  fs.rmSync(dbPath, { force: true });
});

test('apply is atomic on invalid config', async () => {
  process.env.ADMIN_TOKEN = 'test-token';
  const dbPath = path.join(os.tmpdir(), `ad-router-atomic-${Date.now()}.db`);
  const app = await buildApp({
    redisUrl: 'memory://local',
    dbPath,
    configPath,
    migrationPath,
  });

  const beforeVersion = app.runtimeState.version;
  app.store.saveGlobalControls({ wrapper_depth_max: -1 });

  const res = await app.inject({
    method: 'POST',
    url: '/admin/apply',
    headers: authHeader(),
  });

  assert.equal(res.statusCode, 400);
  assert.equal(app.runtimeState.version, beforeVersion);

  await app.close();
  fs.rmSync(dbPath, { force: true });
});

test('routing reorder persists in sqlite', async () => {
  process.env.ADMIN_TOKEN = 'test-token';
  const dbPath = path.join(os.tmpdir(), `ad-router-routing-${Date.now()}.db`);

  const app1 = await buildApp({
    redisUrl: 'memory://local',
    dbPath,
    configPath,
    migrationPath,
  });

  await app1.inject({
    method: 'POST',
    url: '/admin/placements',
    headers: authHeader(),
    payload: {
      placement_id: 'p_test',
      name: 'P Test',
      allowed_domains: ['publisher.example'],
      mode: 'waterfall',
      freq_cap_per_day: 3,
    },
  });

  await app1.inject({
    method: 'POST',
    url: '/admin/demand-endpoints',
    headers: authHeader(),
    payload: {
      demand_id: 'd_a',
      name: 'A',
      vast_url_template: 'https://example.com/vast?placement={placement_id}',
      timeout_ms: 250,
      priority: 1,
      qps_limit: { refill_per_sec: 10, burst: 10 },
      daily_cap: 100,
      max_concurrent: 5,
      allowed_hosts: ['example.com'],
    },
  });

  await app1.inject({
    method: 'POST',
    url: '/admin/demand-endpoints',
    headers: authHeader(),
    payload: {
      demand_id: 'd_b',
      name: 'B',
      vast_url_template: 'https://ads.example.net/vast?placement={placement_id}',
      timeout_ms: 250,
      priority: 2,
      qps_limit: { refill_per_sec: 10, burst: 10 },
      daily_cap: 100,
      max_concurrent: 5,
      allowed_hosts: ['ads.example.net'],
    },
  });

  const reorderRes = await app1.inject({
    method: 'PUT',
    url: '/admin/routing/p_test',
    headers: authHeader(),
    payload: { demand_ids: ['d_b', 'd_a'] },
  });

  assert.equal(reorderRes.statusCode, 200);
  await app1.close();

  const app2 = await buildApp({
    redisUrl: 'memory://local',
    dbPath,
    configPath,
    migrationPath,
  });

  const routingRes = await app2.inject({
    method: 'GET',
    url: '/admin/routing',
    headers: authHeader(),
  });
  const routing = routingRes.json().routing;
  assert.deepEqual(routing.p_test, ['d_b', 'd_a']);

  await app2.close();
  fs.rmSync(dbPath, { force: true });
});
