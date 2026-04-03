import { EventSeverity, HealthState, PlacementType, Status } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { MockMediaoceanClient, type MediaoceanInventoryRecord } from "./client";

const client = new MockMediaoceanClient();

function mapMediaType(type: MediaoceanInventoryRecord["type"]) {
  switch (type) {
    case "VIDEO":
      return PlacementType.VIDEO;
    case "DISPLAY":
      return PlacementType.DISPLAY;
    case "APP":
      return PlacementType.APP;
  }
}

export async function syncMediaoceanInventory(sourceId: string) {
  const source = await prisma.supplySource.findUniqueOrThrow({ where: { id: sourceId } });
  await client.authenticate();
  const inventory = await client.fetchInventory(source.upstreamExternalId ?? source.code);

  const syncedPlacements = [];

  for (const record of inventory) {
    let property = await prisma.property.findUnique({ where: { code: record.propertyCode } });
    if (!property) {
      property = await prisma.property.create({
        data: {
          organizationId: source.organizationId,
          name: record.propertyName,
          code: record.propertyCode,
          domain: record.domain,
          platform: mapMediaType(record.type),
          status: Status.ACTIVE
        }
      });
    }

    const placement = await prisma.placement.upsert({
      where: { code: record.placementCode },
      update: {
        name: record.placementName,
        propertyId: property.id,
        externalPlacementId: record.externalPlacementId,
        type: mapMediaType(record.type),
        width: record.width,
        height: record.height,
        format: record.format,
        status: Status.ACTIVE
      },
      create: {
        organizationId: source.organizationId,
        propertyId: property.id,
        supplySourceId: source.id,
        name: record.placementName,
        code: record.placementCode,
        externalPlacementId: record.externalPlacementId,
        type: mapMediaType(record.type),
        format: record.format,
        width: record.width,
        height: record.height,
        status: Status.ACTIVE
      }
    });

    syncedPlacements.push(placement);
  }

  await prisma.supplySource.update({
    where: { id: source.id },
    data: { lastSyncAt: new Date(), syncStatus: Status.ACTIVE }
  });

  await prisma.healthEvent.create({
    data: {
      organizationId: source.organizationId,
      service: "mediaocean-sync",
      state: HealthState.HEALTHY,
      severity: EventSeverity.INFO,
      message: `Synced ${syncedPlacements.length} Mediaocean inventory records`,
      metadata: { sourceId: source.id }
    }
  });

  return syncedPlacements;
}
