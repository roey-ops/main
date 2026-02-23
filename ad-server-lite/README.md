# ad-server-lite (VAST Ad Router MVP)

Minimal VAST ad router that accepts supply requests, evaluates controls, calls demand VAST tags server-side, resolves wrappers, and returns first valid inline VAST from a waterfall.

## Stack
- Node.js 20+
- Fastify
- Redis
- Undici
- fast-xml-parser
- Docker Compose (api + redis)

## Features implemented
- `GET /vast?placement_id=...` supply endpoint
- Optional `POST /admin/reload-config` with `x-admin-token`
- `GET /health` and `GET /metrics`
- Structured JSON logs with: request_id, placement_id, ip_hash, outcome, chosen_demand_id, latency_ms, errors
- Server-side demand fetch only (waterfall)
- VAST XML parsing/validation
- Wrapper resolution with max depth
- Global deadline enforcement for whole request
- Failure fallback to next demand in waterfall
- Controls:
  - IP token-bucket rate limit
  - Placement token-bucket rate limit
  - Global + per-demand concurrency limits
  - Per-demand QPS bucket
  - Per-demand daily cap
  - Circuit breaker per demand (closed/open/half-open)
  - Frequency cap (Redis TTL)
- SSRF protections:
  - allowlisted hostnames only
  - http/https only
  - private IP ranges blocked

## Project structure
- `/Users/roeyharari/Documents/New project/ad-server-lite/src/server.js`
- `/Users/roeyharari/Documents/New project/ad-server-lite/src/router/vast.js`
- `/Users/roeyharari/Documents/New project/ad-server-lite/src/demand/fetcher.js`
- `/Users/roeyharari/Documents/New project/ad-server-lite/src/controls/*.js`
- `/Users/roeyharari/Documents/New project/ad-server-lite/src/security/ssrf.js`
- `/Users/roeyharari/Documents/New project/ad-server-lite/src/metrics.js`
- `/Users/roeyharari/Documents/New project/ad-server-lite/config/config.yaml`
- `/Users/roeyharari/Documents/New project/ad-server-lite/test/*.test.js`

## Run locally
```bash
cd /Users/roeyharari/Documents/New\ project/ad-server-lite
npm install
npm test
npm start
```

If Redis is not available locally, use local-only in-memory mode:
```bash
REDIS_URL=memory://local npm start
```

## Run with Docker
```bash
cd /Users/roeyharari/Documents/New\ project/ad-server-lite
docker compose up --build
```

## Example curl requests
Valid placement request path (may no-fill if no demand returns valid inline VAST):
```bash
curl -i "http://localhost:3000/vast?placement_id=pre_roll_home&url=https%3A%2F%2Fpublisher.example%2Fvideo&cb=1"
```

No-fill example:
```bash
curl -i "http://localhost:3000/vast?placement_id=mid_roll_article&url=https%3A%2F%2Fpublisher.example%2Fstory&cb=2"
```

Rate-limit example (burst requests from same IP):
```bash
for i in $(seq 1 60); do
  curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/vast?placement_id=pre_roll_home&url=https%3A%2F%2Fpublisher.example%2Fvideo&cb=$i";
done
```

Admin reload config:
```bash
curl -i -X POST "http://localhost:3000/admin/reload-config" -H "x-admin-token: changeme"
```

Metrics:
```bash
curl -s "http://localhost:3000/metrics"
```
