import bcrypt from "bcryptjs";
import { PrismaClient, ConnectionType, HealthState, PlacementType, RouteMode, SourceType, Status, ThrottleScope, UserRole, EventSeverity, LogDirection } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD ?? "ChangeMe123!", 10);

  const organization = await prisma.organization.upsert({
    where: { slug: "demo-org" },
    update: { name: "Demo Organization" },
    create: {
      name: "Demo Organization",
      slug: "demo-org",
      status: Status.ACTIVE,
      settings: { timezone: "UTC", defaultCurrency: "USD" }
    }
  });

  const user = await prisma.user.upsert({
    where: { email: process.env.ADMIN_EMAIL ?? "admin@example.com" },
    update: { passwordHash, role: UserRole.SUPER_ADMIN, organizationId: organization.id },
    create: {
      email: process.env.ADMIN_EMAIL ?? "admin@example.com",
      name: "Platform Admin",
      passwordHash,
      role: UserRole.SUPER_ADMIN,
      status: Status.ACTIVE,
      organizationId: organization.id
    }
  });

  const property = await prisma.property.upsert({
    where: { code: "publisher-web" },
    update: {},
    create: {
      organizationId: organization.id,
      name: "Publisher Web",
      code: "publisher-web",
      status: Status.ACTIVE,
      domain: "publisher.example",
      platform: PlacementType.VIDEO,
      metadata: { vertical: "news" }
    }
  });

  const source = await prisma.supplySource.upsert({
    where: { code: "mediaocean-demo" },
    update: {},
    create: {
      organizationId: organization.id,
      name: "Mediaocean Demo Source",
      code: "mediaocean-demo",
      type: SourceType.MEDIAOCEAN,
      status: Status.ACTIVE,
      adapterKey: "mock-mediaocean",
      upstreamExternalId: "mo-account-001",
      authConfig: { clientId: "demo", clientSecret: "demo" },
      syncConfig: { inventoryScope: "video" },
      syncStatus: Status.ACTIVE
    }
  });

  const placement = await prisma.placement.upsert({
    where: { code: "pre-roll-home" },
    update: {},
    create: {
      organizationId: organization.id,
      propertyId: property.id,
      supplySourceId: source.id,
      name: "Pre-roll Home",
      code: "pre-roll-home",
      externalPlacementId: "mo-placement-101",
      status: Status.ACTIVE,
      type: PlacementType.VIDEO,
      format: "instream",
      width: 1920,
      height: 1080,
      floorCpm: 2.5,
      metadata: { page: "homepage", player: "html5" }
    }
  });

  const connection = await prisma.sspConnection.upsert({
    where: { code: "pubmatic-primary" },
    update: {},
    create: {
      organizationId: organization.id,
      name: "PubMatic Primary",
      code: "pubmatic-primary",
      type: ConnectionType.PUBMATIC,
      status: Status.ACTIVE,
      endpointBaseUrl: process.env.PUBMATIC_BASE_URL ?? "https://api.pubmatic.example",
      authConfig: { apiKey: process.env.PUBMATIC_API_KEY ?? "mock-pubmatic-key" },
      settings: { seatId: "seat-demo", timeoutMs: 1200 }
    }
  });

  const mapping = await prisma.pubmaticMapping.upsert({
    where: {
      placementId_sspConnectionId: {
        placementId: placement.id,
        sspConnectionId: connection.id
      }
    },
    update: {},
    create: {
      placementId: placement.id,
      sspConnectionId: connection.id,
      status: Status.ACTIVE,
      pubmaticSiteId: "site-1001",
      pubmaticAdUnitId: "adunit-1001",
      pubmaticAdUnitName: "Pre-roll Home",
      pubmaticPublisherId: "publisher-1001",
      payloadSnapshot: { adUnitCode: placement.code, format: placement.format },
      lastExportStatus: Status.PENDING
    }
  });

  const route = await prisma.demandRoute.create({
    data: {
      organizationId: organization.id,
      placementId: placement.id,
      sspConnectionId: connection.id,
      name: "Primary PubMatic Route",
      priority: 1,
      routeMode: RouteMode.PRIMARY,
      status: Status.ACTIVE,
      trafficPercent: 100,
      allowlistedDomains: ["publisher.example"],
      blocklistedDomains: [],
      filters: { mediaTypes: ["video"], countries: ["US", "IL"] }
    }
  }).catch(async () => {
    return prisma.demandRoute.findFirstOrThrow({ where: { placementId: placement.id, sspConnectionId: connection.id } });
  });

  await prisma.throttleRule.create({
    data: {
      organizationId: organization.id,
      supplySourceId: source.id,
      placementId: placement.id,
      name: "Default Placement Throttle",
      scope: ThrottleScope.PLACEMENT,
      status: Status.ACTIVE,
      requestsPerMin: 600,
      burstLimit: 60,
      allowlist: ["publisher.example"],
      blocklist: []
    }
  }).catch(() => null);

  await prisma.healthEvent.create({
    data: {
      organizationId: organization.id,
      service: "pubmatic-connector",
      state: HealthState.HEALTHY,
      severity: EventSeverity.INFO,
      message: "Seeded PubMatic connector is ready",
      metadata: { connectionId: connection.id }
    }
  });

  await prisma.requestLog.create({
    data: {
      organizationId: organization.id,
      supplySourceId: source.id,
      placementId: placement.id,
      demandRouteId: route.id,
      traceId: "seed-trace-001",
      direction: LogDirection.INTERNAL,
      statusCode: 202,
      latencyMs: 45,
      requestPath: "/api/pubmatic/export",
      method: "POST",
      domain: "publisher.example",
      propertyCode: property.code,
      metadata: { userId: user.id, mappingId: mapping.id }
    }
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
