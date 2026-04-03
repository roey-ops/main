import { Router } from "express";
import { Status, ThrottleScope } from "@prisma/client";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { parseWithSchema } from "../../lib/http";
import { prisma } from "../../lib/prisma";
import { paramAsString } from "../../lib/params";

const throttleSchema = z.object({
  organizationId: z.string().cuid().optional(),
  supplySourceId: z.string().cuid().optional(),
  placementId: z.string().cuid().optional(),
  name: z.string().min(2),
  scope: z.nativeEnum(ThrottleScope),
  status: z.nativeEnum(Status).default(Status.ACTIVE),
  requestsPerMin: z.number().int().positive(),
  burstLimit: z.number().int().positive(),
  allowlist: z.array(z.string()).default([]),
  blocklist: z.array(z.string()).default([]),
  filters: z.record(z.any()).optional()
});

export const throttleRulesRouter = Router();

throttleRulesRouter.get("/", asyncHandler(async (_req, res) => {
  const data = await prisma.throttleRule.findMany({
    include: { placement: true, supplySource: true },
    orderBy: { updatedAt: "desc" }
  });
  res.json({ data });
}));

throttleRulesRouter.post("/", asyncHandler(async (req, res) => {
  const body = parseWithSchema(throttleSchema, req.body);
  const rule = await prisma.throttleRule.create({ data: body });
  res.status(201).json({ data: rule });
}));

throttleRulesRouter.put("/:id", asyncHandler(async (req, res) => {
  const body = parseWithSchema(throttleSchema.partial(), req.body);
  const rule = await prisma.throttleRule.update({ where: { id: paramAsString(req.params.id) }, data: body });
  res.json({ data: rule });
}));

throttleRulesRouter.delete("/:id", asyncHandler(async (req, res) => {
  await prisma.throttleRule.delete({ where: { id: paramAsString(req.params.id) } });
  res.status(204).send();
}));
