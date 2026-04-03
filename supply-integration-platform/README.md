# Supply Integration Platform MVP

Production-minded MVP for managing upstream supply ingestion, internal inventory normalization, PubMatic SSP mappings, routing controls, and operational visibility.

## What it does

This project acts as a backend and admin control plane between a Mediaocean-like upstream ad source and a PubMatic SSP integration layer.

It includes:
- Express + TypeScript API
- Prisma + PostgreSQL schema and seed data
- React + TypeScript admin UI
- Mediaocean adapter abstraction with mocked client
- PubMatic connector abstraction with mocked export flow
- Supply source, property, placement, mapping, routing, throttle, request log, and health-event management
- JWT auth for admin users
- Swagger UI at `/docs`

## Project Structure

```text
supply-integration-platform/
  apps/
    api/
      prisma/
        schema.prisma
        migrations/0001_init/migration.sql
        seed.ts
      src/
        config/
        lib/
        middleware/
        modules/
          auth/
          organizations/
          properties/
          supply-sources/
          placements/
          ssp-connections/
          mediaocean/
          pubmatic/
          routing/
          request-logs/
          throttle-rules/
          health/
          health-events/
        app.ts
        router.ts
        server.ts
    admin/
      src/
        api/
        components/
        context/
        layout/
        pages/
        styles/
```

## Architecture Notes

### Backend
- `auth`: JWT login and authenticated admin access
- `supply-sources`: upstream source registration and toggling
- `properties`: domain/app owner definitions
- `placements`: normalized inventory units
- `mediaocean`: generic adapter boundary and sync service
- `ssp-connections`: connector settings, currently PubMatic-focused
- `pubmatic`: mapping validation, payload building, mocked export, retry loop
- `routing`: demand route evaluation, toggles, allowlist/blocklist and throttle enforcement
- `request-logs`: structured request/event visibility
- `health` and `health-events`: operational status and recent system signals
- `throttle-rules`: traffic ceilings and filters

### Vendor isolation
Real vendor contracts are intentionally isolated.

Mediaocean-specific placeholders live in:
- `apps/api/src/modules/mediaocean/client.ts`
- `apps/api/src/modules/mediaocean/service.ts`

PubMatic-specific placeholders live in:
- `apps/api/src/modules/pubmatic/connector.ts`
- `apps/api/src/modules/pubmatic/service.ts`

These are the files to replace when real API specs, auth methods, and payload contracts are available.

## Core Entities

The Prisma schema defines:
- `Organization`
- `User`
- `Property`
- `SupplySource`
- `Placement`
- `SspConnection`
- `PubmaticMapping`
- `DemandRoute`
- `RequestLog`
- `ThrottleRule`
- `HealthEvent`

Each entity includes timestamps and status flags. Relations are designed so the system can grow to multiple SSPs and multiple upstream supply adapters.

## Local Setup

### 1. Start Postgres
```bash
cd /Users/roeyharari/Documents/New_project/supply-integration-platform
docker compose up -d
```

### 2. Install dependencies
```bash
cd /Users/roeyharari/Documents/New_project/supply-integration-platform
npm install
```

### 3. Configure environment
```bash
cp .env.example .env
```

### 4. Generate Prisma client and run migration
```bash
npm run db:generate
npm run db:migrate
```

### 5. Seed demo data
```bash
npm run db:seed
```

### 6. Run API and admin UI
```bash
npm run dev
```

API:
- `http://localhost:3001/api`
- Swagger: `http://localhost:3001/docs`

Admin UI:
- `http://localhost:5173`

Default seeded admin credentials:
- email: `admin@example.com`
- password: `ChangeMe123!`

## API Surface

### Public
- `POST /api/auth/login`
- `GET /api/health`

### Authenticated admin
- `GET/POST/PUT/DELETE /api/properties`
- `GET/POST/PUT/DELETE /api/supply-sources`
- `POST /api/supply-sources/:id/toggle`
- `GET/POST/PUT/DELETE /api/placements`
- `GET/POST/PUT/DELETE /api/ssp-connections`
- `POST /api/mediaocean/sources/:sourceId/sync`
- `GET/POST /api/pubmatic/mappings`
- `POST /api/pubmatic/export/:mappingId`
- `GET/POST/PUT/DELETE /api/routing/routes`
- `POST /api/routing/routes/:id/toggle`
- `POST /api/routing/evaluate`
- `GET/POST/PUT/DELETE /api/throttle-rules`
- `GET /api/request-logs`
- `GET /api/health-events`
- `GET /api/organizations`

## Admin UI Pages

The React admin includes:
- Login
- Dashboard
- Supply sources list
- Placements list
- Create supply
- PubMatic connection + mapping management
- Sync status and health events
- Request logs
- Route controls
- Throttle controls

## Mocked flows

### Mediaocean sync
The Mediaocean client currently returns mocked inventory records. Syncing a source will:
- authenticate with the mock client
- fetch mocked inventory rows
- create or update internal `Property` and `Placement` objects
- stamp sync health events

### PubMatic export
The PubMatic connector currently:
- validates required mapping fields
- builds a normalized export payload
- retries up to 3 times
- writes export state back to `PubmaticMapping`
- creates an outbound request log entry

## Security and ops notes

Included in the MVP:
- password hashing with `bcryptjs`
- JWT auth
- CORS and helmet
- request-size limit
- admin rate limiting
- structured JSON logging with Pino
- metrics counter snapshot in health response

Not yet production-complete:
- secret manager integration
- refresh tokens / session revocation
- audit trails for config edits
- background job queue
- distributed rate limiter store
- real vendor auth flows
- automated tests for the new codebase

## Next logical extensions
- add asynchronous sync/export jobs via BullMQ or Temporal
- split routing evaluation into a real runtime path and admin control path
- add OpenAPI annotations per route
- introduce RBAC per organization
- support multiple SSP connector implementations behind the same interface
