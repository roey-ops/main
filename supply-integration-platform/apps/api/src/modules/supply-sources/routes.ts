import { Router } from "express";
import { SourceType, Status } from "@prisma/client";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { parsePagination, parseWithSchema } from "../../lib/http";
import { prisma } from "../../lib/prisma";
import { paramAsString } from "../../lib/params";

const supplySourceSchema = z.object({
  organizationId: z.string().cuid(),
  name: z.string().min(2),
  code: z.string().min(2),
  type: z.nativeEnum(SourceType),
  status: z.nativeEnum(Status).default(Status.PENDING),
  adapterKey: z.string().min(2),
  upstreamExternalId: z.string().optional(),
  authConfig: z.record(z.any()).optional(),
  syncConfig: z.record(z.any()).optional(),
  notes: z.string().optional()
});

export const supplySourcesRouter = Router();

supplySourcesRouter.get("/", asyncHandler(async (req, res) => {
  const { page, pageSize, skip } = parsePagination(req.query);
  const [data, total] = await Promise.all([
    prisma.supplySource.findMany({
      skip,
      take: pageSize,
      include: { _count: { select: { placements: true } } },
      orderBy: { updatedAt: "desc" }
    }),
    prisma.supplySource.count()
  ]);
  res.json({ data, pagination: { page, pageSize, total } });
}));

supplySourcesRouter.post("/", asyncHandler(async (req, res) => {
  const body = parseWithSchema(supplySourceSchema, req.body);
  const source = await prisma.supplySource.create({ data: body });
  res.status(201).json({ data: source });
}));

supplySourcesRouter.put("/:id", asyncHandler(async (req, res) => {
  const body = parseWithSchema(supplySourceSchema.partial(), req.body);
  const source = await prisma.supplySource.update({ where: { id: paramAsString(req.params.id) }, data: body });
  res.json({ data: source });
}));

supplySourcesRouter.delete("/:id", asyncHandler(async (req, res) => {
  await prisma.supplySource.delete({ where: { id: paramAsString(req.params.id) } });
  res.status(204).send();
}));

supplySourcesRouter.post("/:id/toggle", asyncHandler(async (req, res) => {
  const source = await prisma.supplySource.findUniqueOrThrow({ where: { id: paramAsString(req.params.id) } });
  const nextStatus = source.status === Status.ACTIVE ? Status.DISABLED : Status.ACTIVE;
  const updated = await prisma.supplySource.update({ where: { id: source.id }, data: { status: nextStatus } });
  res.json({ data: updated });
}));
