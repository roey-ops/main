# ad-server-lite (VAST Ad Router + Admin UI)

Fastify-based VAST ad router with admin UI for managing placements, demand endpoints, routing waterfall, and global controls.

## Stack
- API: Node.js 20+, Fastify
- Admin UI: React + Vite + TypeScript + Tailwind
- Redis: rate limits / caps / circuit breaker state
- Persistence: SQLite (`better-sqlite3`) for admin-managed config

## Features
- Public endpoints:
  - `GET /vast`
  - `GET /health`
  - `GET /metrics`
- Admin API (`/admin/*`, Bearer token required):
  - Placements CRUD
  - Demand endpoints CRUD
  - Routing reorder per placement
  - Global controls update
  - `POST /admin/apply` (atomic runtime swap)
  - `POST /admin/test-demand`
  - `GET /admin/export-config` (YAML-compatible shape)
- Optional compatibility endpoint:
  - `POST /admin/reload-config` with `x-admin-token` (reloads from file)

## Repo layout
- `/Users/roeyharari/Documents/New project/ad-server-lite/src` API source
- `/Users/roeyharari/Documents/New project/ad-server-lite/apps/admin` Admin UI
- `/Users/roeyharari/Documents/New project/ad-server-lite/config/config.yaml` seed config
- `/Users/roeyharari/Documents/New project/ad-server-lite/migrations/001_init.sql` SQLite schema

## Environment variables
- `ADMIN_TOKEN` (required for `/admin/*`)
- `REDIS_URL` (default `redis://127.0.0.1:6379`, supports `memory://local` for local fallback)
- `DB_PATH` (default `./data/admin.db`)
- `CONFIG_PATH` (seed config)
- `PORT`, `HOST`

## Run in dev (local)
API:
```bash
cd /Users/roeyharari/Documents/New\ project/ad-server-lite
npm install
ADMIN_TOKEN=changeme REDIS_URL=memory://local npm start
```

Admin UI:
```bash
cd /Users/roeyharari/Documents/New\ project/ad-server-lite/apps/admin
npm install
VITE_API_BASE=http://localhost:3000 npm run dev
```

Open UI at `http://localhost:5173`.

## Run tests
```bash
cd /Users/roeyharari/Documents/New\ project/ad-server-lite
npm test
```

## Docker compose
```bash
cd /Users/roeyharari/Documents/New\ project/ad-server-lite
docker compose up
```

Services:
- API: `http://localhost:3000`
- Admin UI (dev server): `http://localhost:5173`
- Redis: `localhost:6379`

## Cloudflare production (Option A)
Use Cloudflare as edge/security and run API on VM/container:
- Full runbook: `/Users/roeyharari/Documents/New project/ad-server-lite/deploy/cloudflare/README.md`
- Tunnel template: `/Users/roeyharari/Documents/New project/ad-server-lite/deploy/cloudflare/cloudflared-config.example.yml`
- Optional Nginx local proxy template: `/Users/roeyharari/Documents/New project/ad-server-lite/deploy/cloudflare/nginx-api.conf.example`
- Admin Pages env example: `/Users/roeyharari/Documents/New project/ad-server-lite/apps/admin/.env.production.example`

## Production build path for admin UI
Build UI:
```bash
cd /Users/roeyharari/Documents/New\ project/ad-server-lite/apps/admin
npm install
npm run build
```

Serve from API:
```bash
cd /Users/roeyharari/Documents/New\ project/ad-server-lite
ADMIN_UI_DIST=/Users/roeyharari/Documents/New\ project/ad-server-lite/apps/admin/dist ADMIN_TOKEN=changeme npm start
```

UI is served at `/admin-ui`.

## Admin API curl examples
Set token:
```bash
export TOKEN=changeme
```

Create placement:
```bash
curl -i -X POST http://localhost:3000/admin/placements \
  -H "Authorization: Bearer $TOKEN" \
  -H "content-type: application/json" \
  -d '{
    "placement_id":"pre_roll_custom",
    "name":"Pre-roll Custom",
    "allowed_domains":["publisher.example"],
    "mode":"waterfall",
    "freq_cap_per_day":3,
    "per_ip_ratelimit":{"refill_per_sec":20,"burst":20},
    "per_placement_ratelimit":{"refill_per_sec":100,"burst":120}
  }'
```

Create demand endpoint:
```bash
curl -i -X POST http://localhost:3000/admin/demand-endpoints \
  -H "Authorization: Bearer $TOKEN" \
  -H "content-type: application/json" \
  -d '{
    "demand_id":"demand_custom",
    "name":"Demand Custom",
    "vast_url_template":"https://example.com/vast?placement={placement_id}&cb={cb}",
    "timeout_ms":250,
    "priority":1,
    "qps_limit":{"refill_per_sec":10,"burst":10},
    "daily_cap":1000,
    "max_concurrent":5,
    "allowed_hosts":["example.com"]
  }'
```

Set routing order:
```bash
curl -i -X PUT http://localhost:3000/admin/routing/pre_roll_custom \
  -H "Authorization: Bearer $TOKEN" \
  -H "content-type: application/json" \
  -d '{"demand_ids":["demand_custom"]}'
```

Apply runtime config atomically:
```bash
curl -i -X POST http://localhost:3000/admin/apply \
  -H "Authorization: Bearer $TOKEN"
```

Export current config in router shape:
```bash
curl -s http://localhost:3000/admin/export-config \
  -H "Authorization: Bearer $TOKEN"
```

Test demand tag:
```bash
curl -s -X POST http://localhost:3000/admin/test-demand \
  -H "Authorization: Bearer $TOKEN" \
  -H "content-type: application/json" \
  -d '{"demand_id":"demand_custom","sample_params":{"placement_id":"pre_roll_custom"}}'
```

Call VAST:
```bash
curl -i "http://localhost:3000/vast?placement_id=pre_roll_custom&url=https%3A%2F%2Fpublisher.example%2Fwatch&cb=123"
```
