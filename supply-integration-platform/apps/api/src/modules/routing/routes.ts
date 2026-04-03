import { Router } from "express";
import { RouteMode, Status } from "@prisma/client";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { parseWithSchema } from "../../lib/http";
import { prisma } from "../../lib/prisma";
import { paramAsString } from "../../lib/params";
import { evaluateRoute } from "./engine";

const routeSchema = z.object({
  organizationId: z.string().cuid(),
  placementId: z.string().cuid(),
  sspConnectionId: z.string().cuid(),
  name: z.string().min(2),
  priority: z.number().int().nonnegative().default(100),
  routeMode: z.nativeEnum(RouteMode).default(RouteMode.PRIMARY),
  status: z.nativeEnum(Status).default(Status.ACTIVE),
  trafficPercent: z.number().int().min(0).max(100).default(100),
  allowlistedDomains: z.array(z.string()).default([]),
  blocklistedDomains: z.array(z.string()).default([]),
  filters: z.record(z.any()).optional(),
  notes: z.string().optional()
});

export const routingRouter = Router();

routingRouter.get("/routes", asyncHandler(async (_req, res) => {
  const data = await prisma.demandRoute.findMany({
    include: { placement: true, sspConnection: true },
    orderBy: [{ placementId: "asc" }, { priority: "asc" }]
  });
  res.json({ data });
}));

routingRouter.post("/routes", asyncHandler(async (req, res) => {
  const body = parseWithSchema(routeSchema, req.body);
  const route = await prisma.demandRoute.create({ data: body });
  res.status(201).json({ data: route });
}));

routingRouter.put("/routes/:id", asyncHandler(async (req, res) => {
  const body = parseWithSchema(routeSchema.partial(), req.body);
  const route = await prisma.demandRoute.update({ where: { id: paramAsString(req.params.id) }, data: body });
  res.json({ data: route });
}));

routingRouter.delete("/routes/:id", asyncHandler(async (req, res) => {
  await prisma.demandRoute.delete({ where: { id: paramAsString(req.params.id) } });
  res.status(204).send();
}));

routingRouter.post("/routes/:id/toggle", asyncHandler(async (req, res) => {
  const route = await prisma.demandRoute.findUniqueOrThrow({ where: { id: paramAsString(req.params.id) } });
  const updated = await prisma.demandRoute.update({
    where: { id: route.id },
    data: { status: route.status === Status.ACTIVE ? Status.DISABLED : Status.ACTIVE }
  });
  res.json({ data: updated });
}));

routingRouter.post("/evaluate", asyncHandler(async (req, res) => {
  const body = parseWithSchema(z.object({ placementCode: z.string(), domain: z.string().optional() }), req.body);
  const decision = await evaluateRoute(body.placementCode, body.domain);
  res.json({ data: decision });
}));
