CREATE TYPE "Status" AS ENUM ('ACTIVE', 'INACTIVE', 'DISABLED', 'ERROR', 'PENDING', 'ARCHIVED');
CREATE TYPE "SourceType" AS ENUM ('MEDIAOCEAN', 'MANUAL', 'CUSTOM');
CREATE TYPE "ConnectionType" AS ENUM ('PUBMATIC', 'GENERIC_SSP');
CREATE TYPE "PlacementType" AS ENUM ('WEB', 'VIDEO', 'APP', 'CTV', 'DISPLAY', 'AUDIO');
CREATE TYPE "RouteMode" AS ENUM ('PRIMARY', 'FALLBACK', 'MIRROR', 'TEST');
CREATE TYPE "ThrottleScope" AS ENUM ('GLOBAL', 'ORGANIZATION', 'SOURCE', 'PLACEMENT', 'PROPERTY', 'ADMIN_API');
CREATE TYPE "EventSeverity" AS ENUM ('INFO', 'WARN', 'ERROR', 'CRITICAL');
CREATE TYPE "LogDirection" AS ENUM ('INBOUND', 'OUTBOUND', 'INTERNAL');
CREATE TYPE "HealthState" AS ENUM ('HEALTHY', 'DEGRADED', 'DOWN');
CREATE TYPE "UserRole" AS ENUM ('SUPER_ADMIN', 'ORG_ADMIN', 'OPERATOR', 'ANALYST');

CREATE TABLE "Organization" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL UNIQUE,
  "status" "Status" NOT NULL DEFAULT 'ACTIVE',
  "settings" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "User" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT,
  "email" TEXT NOT NULL UNIQUE,
  "passwordHash" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "role" "UserRole" NOT NULL DEFAULT 'ORG_ADMIN',
  "status" "Status" NOT NULL DEFAULT 'ACTIVE',
  "lastLoginAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "User_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "Property" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "code" TEXT NOT NULL UNIQUE,
  "status" "Status" NOT NULL DEFAULT 'ACTIVE',
  "domain" TEXT,
  "appBundle" TEXT,
  "platform" "PlacementType" NOT NULL DEFAULT 'WEB',
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Property_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "SupplySource" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "code" TEXT NOT NULL UNIQUE,
  "type" "SourceType" NOT NULL,
  "status" "Status" NOT NULL DEFAULT 'PENDING',
  "adapterKey" TEXT NOT NULL,
  "upstreamExternalId" TEXT,
  "authConfig" JSONB,
  "syncConfig" JSONB,
  "lastSyncAt" TIMESTAMP(3),
  "syncStatus" "Status" NOT NULL DEFAULT 'PENDING',
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SupplySource_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "Placement" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  "propertyId" TEXT NOT NULL,
  "supplySourceId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "code" TEXT NOT NULL UNIQUE,
  "externalPlacementId" TEXT,
  "status" "Status" NOT NULL DEFAULT 'ACTIVE',
  "type" "PlacementType" NOT NULL,
  "format" TEXT NOT NULL,
  "width" INTEGER,
  "height" INTEGER,
  "floorCpm" DECIMAL(10,4),
  "currency" TEXT NOT NULL DEFAULT 'USD',
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Placement_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "Placement_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "Placement_supplySourceId_fkey" FOREIGN KEY ("supplySourceId") REFERENCES "SupplySource"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "SspConnection" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "code" TEXT NOT NULL UNIQUE,
  "type" "ConnectionType" NOT NULL,
  "status" "Status" NOT NULL DEFAULT 'PENDING',
  "endpointBaseUrl" TEXT,
  "authConfig" JSONB,
  "settings" JSONB,
  "lastSyncedAt" TIMESTAMP(3),
  "lastValidatedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SspConnection_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "PubmaticMapping" (
  "id" TEXT PRIMARY KEY,
  "placementId" TEXT NOT NULL,
  "sspConnectionId" TEXT NOT NULL,
  "status" "Status" NOT NULL DEFAULT 'PENDING',
  "pubmaticSiteId" TEXT,
  "pubmaticAdUnitId" TEXT,
  "pubmaticAdUnitName" TEXT,
  "pubmaticPublisherId" TEXT,
  "payloadSnapshot" JSONB,
  "validationErrors" JSONB,
  "lastExportedAt" TIMESTAMP(3),
  "lastExportStatus" "Status" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PubmaticMapping_placementId_fkey" FOREIGN KEY ("placementId") REFERENCES "Placement"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "PubmaticMapping_sspConnectionId_fkey" FOREIGN KEY ("sspConnectionId") REFERENCES "SspConnection"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "PubmaticMapping_placementId_sspConnectionId_key" UNIQUE ("placementId", "sspConnectionId")
);

CREATE TABLE "DemandRoute" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  "placementId" TEXT NOT NULL,
  "sspConnectionId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "priority" INTEGER NOT NULL DEFAULT 100,
  "routeMode" "RouteMode" NOT NULL DEFAULT 'PRIMARY',
  "status" "Status" NOT NULL DEFAULT 'ACTIVE',
  "trafficPercent" INTEGER NOT NULL DEFAULT 100,
  "allowlistedDomains" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "blocklistedDomains" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "filters" JSONB,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DemandRoute_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "DemandRoute_placementId_fkey" FOREIGN KEY ("placementId") REFERENCES "Placement"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "DemandRoute_sspConnectionId_fkey" FOREIGN KEY ("sspConnectionId") REFERENCES "SspConnection"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "RequestLog" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT,
  "supplySourceId" TEXT,
  "placementId" TEXT,
  "demandRouteId" TEXT,
  "traceId" TEXT NOT NULL,
  "direction" "LogDirection" NOT NULL,
  "statusCode" INTEGER,
  "latencyMs" INTEGER,
  "requestPath" TEXT NOT NULL,
  "method" TEXT NOT NULL,
  "domain" TEXT,
  "propertyCode" TEXT,
  "errorMessage" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RequestLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "RequestLog_supplySourceId_fkey" FOREIGN KEY ("supplySourceId") REFERENCES "SupplySource"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "RequestLog_placementId_fkey" FOREIGN KEY ("placementId") REFERENCES "Placement"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "RequestLog_demandRouteId_fkey" FOREIGN KEY ("demandRouteId") REFERENCES "DemandRoute"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "ThrottleRule" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT,
  "supplySourceId" TEXT,
  "placementId" TEXT,
  "name" TEXT NOT NULL,
  "scope" "ThrottleScope" NOT NULL,
  "status" "Status" NOT NULL DEFAULT 'ACTIVE',
  "requestsPerMin" INTEGER NOT NULL,
  "burstLimit" INTEGER NOT NULL,
  "allowlist" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "blocklist" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "filters" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ThrottleRule_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "ThrottleRule_supplySourceId_fkey" FOREIGN KEY ("supplySourceId") REFERENCES "SupplySource"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "ThrottleRule_placementId_fkey" FOREIGN KEY ("placementId") REFERENCES "Placement"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "HealthEvent" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT,
  "service" TEXT NOT NULL,
  "state" "HealthState" NOT NULL,
  "severity" "EventSeverity" NOT NULL,
  "message" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HealthEvent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "Property_organizationId_idx" ON "Property"("organizationId");
CREATE INDEX "SupplySource_organizationId_idx" ON "SupplySource"("organizationId");
CREATE INDEX "SupplySource_status_idx" ON "SupplySource"("status");
CREATE INDEX "Placement_organizationId_idx" ON "Placement"("organizationId");
CREATE INDEX "Placement_propertyId_idx" ON "Placement"("propertyId");
CREATE INDEX "Placement_supplySourceId_idx" ON "Placement"("supplySourceId");
CREATE INDEX "SspConnection_organizationId_idx" ON "SspConnection"("organizationId");
CREATE INDEX "PubmaticMapping_status_idx" ON "PubmaticMapping"("status");
CREATE INDEX "DemandRoute_organizationId_idx" ON "DemandRoute"("organizationId");
CREATE INDEX "DemandRoute_placementId_status_priority_idx" ON "DemandRoute"("placementId", "status", "priority");
CREATE INDEX "RequestLog_traceId_idx" ON "RequestLog"("traceId");
CREATE INDEX "RequestLog_createdAt_idx" ON "RequestLog"("createdAt");
CREATE INDEX "ThrottleRule_scope_status_idx" ON "ThrottleRule"("scope", "status");
CREATE INDEX "HealthEvent_service_createdAt_idx" ON "HealthEvent"("service", "createdAt");
