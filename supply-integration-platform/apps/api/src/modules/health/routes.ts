import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/async-handler";
import { getMetricsSnapshot } from "../../lib/metrics";

export const healthRouter = Router();

healthRouter.get("/", asyncHandler(async (_req, res) => {
  const [supplySources, placements, requestLogs, lastEvents] = await Promise.all([
    prisma.supplySource.count(),
    prisma.placement.count(),
    prisma.requestLog.count(),
    prisma.healthEvent.findMany({ take: 5, orderBy: { createdAt: "desc" } })
  ]);

  res.json({
    status: "ok",
    counters: { supplySources, placements, requestLogs },
    metrics: getMetricsSnapshot(),
    lastEvents
  });
}));
