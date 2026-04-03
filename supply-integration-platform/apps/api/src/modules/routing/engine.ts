import { ApiError } from "../../lib/http";
import { prisma } from "../../lib/prisma";
import { LogDirection, Status } from "@prisma/client";

export async function evaluateRoute(placementCode: string, domain?: string) {
  const placement = await prisma.placement.findUnique({
    where: { code: placementCode },
    include: {
      supplySource: true,
      demandRoutes: {
        where: { status: Status.ACTIVE },
        include: { sspConnection: true },
        orderBy: { priority: "asc" }
      },
      throttleRules: {
        where: { status: Status.ACTIVE }
      }
    }
  });

  if (!placement) {
    throw new ApiError(404, "Placement not found");
  }
  if (placement.status !== Status.ACTIVE || placement.supplySource.status !== Status.ACTIVE) {
    throw new ApiError(409, "Placement or supply source is inactive");
  }

  const now = new Date();
  const oneMinuteAgo = new Date(now.getTime() - 60_000);
  for (const rule of placement.throttleRules) {
    if (rule.blocklist.includes(domain ?? "")) {
      throw new ApiError(403, "Domain is blocked by throttle rule");
    }
    if (rule.allowlist.length > 0 && domain && !rule.allowlist.includes(domain)) {
      throw new ApiError(403, "Domain is not allowlisted");
    }
    const recentCount = await prisma.requestLog.count({
      where: {
        placementId: placement.id,
        createdAt: { gte: oneMinuteAgo }
      }
    });
    if (recentCount >= rule.requestsPerMin) {
      throw new ApiError(429, `Throttle exceeded for rule ${rule.name}`);
    }
  }

  const selected = placement.demandRoutes.find((route) => {
    if (route.trafficPercent <= 0) return false;
    if (domain && route.blocklistedDomains.includes(domain)) return false;
    if (route.allowlistedDomains.length > 0 && domain && !route.allowlistedDomains.includes(domain)) return false;
    return route.sspConnection.status === Status.ACTIVE;
  });

  if (!selected) {
    throw new ApiError(404, "No active route matched");
  }

  await prisma.requestLog.create({
    data: {
      organizationId: placement.organizationId,
      supplySourceId: placement.supplySourceId,
      placementId: placement.id,
      demandRouteId: selected.id,
      traceId: `route-${placement.code}-${Date.now()}`,
      direction: LogDirection.INBOUND,
      statusCode: 200,
      requestPath: "/api/routing/evaluate",
      method: "POST",
      domain,
      metadata: { sspConnectionId: selected.sspConnectionId }
    }
  });

  return {
    placement,
    selectedRoute: selected,
    sspConnection: selected.sspConnection
  };
}
