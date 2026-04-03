import { LogDirection, Status } from "@prisma/client";
import { ApiError } from "../../lib/http";
import { prisma } from "../../lib/prisma";
import { buildPubmaticPayload, MockPubmaticConnector } from "./connector";

const connector = new MockPubmaticConnector();

export async function exportPubmaticMapping(mappingId: string) {
  const mapping = await prisma.pubmaticMapping.findUnique({
    where: { id: mappingId },
    include: { placement: true, sspConnection: true }
  });

  if (!mapping) {
    throw new ApiError(404, "PubMatic mapping not found");
  }

  const { payload, errors } = buildPubmaticPayload(mapping.placement, mapping);

  if (errors.length > 0) {
    await prisma.pubmaticMapping.update({
      where: { id: mapping.id },
      data: { validationErrors: errors, lastExportStatus: Status.ERROR }
    });
    throw new ApiError(400, "PubMatic mapping validation failed", errors);
  }

  let lastError: unknown = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await connector.pushMapping(payload, mapping.sspConnection);
      const updated = await prisma.pubmaticMapping.update({
        where: { id: mapping.id },
        data: {
          pubmaticAdUnitId: response.externalId,
          payloadSnapshot: payload,
          validationErrors: [],
          lastExportedAt: new Date(),
          lastExportStatus: Status.ACTIVE,
          status: Status.ACTIVE
        }
      });

      await prisma.requestLog.create({
        data: {
          organizationId: mapping.placement.organizationId,
          placementId: mapping.placementId,
          traceId: `pubmatic-${mapping.id}-${attempt}`,
          direction: LogDirection.OUTBOUND,
          statusCode: 202,
          requestPath: "/api/pubmatic/export",
          method: "POST",
          latencyMs: 120,
          metadata: { payload, attempt }
        }
      });

      return updated;
    } catch (error) {
      lastError = error;
    }
  }

  await prisma.pubmaticMapping.update({
    where: { id: mapping.id },
    data: { lastExportStatus: Status.ERROR, validationErrors: { connectorError: String(lastError) } }
  });
  throw new ApiError(502, "PubMatic export failed", lastError);
}
