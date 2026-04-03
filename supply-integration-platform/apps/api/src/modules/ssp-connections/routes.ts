import { Router } from "express";
import { ConnectionType, Status } from "@prisma/client";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { parsePagination, parseWithSchema } from "../../lib/http";
import { prisma } from "../../lib/prisma";
import { paramAsString } from "../../lib/params";

const connectionSchema = z.object({
  organizationId: z.string().cuid(),
  name: z.string().min(2),
  code: z.string().min(2),
  type: z.nativeEnum(ConnectionType),
  status: z.nativeEnum(Status).default(Status.PENDING),
  endpointBaseUrl: z.string().url().optional(),
  authConfig: z.record(z.any()).optional(),
  settings: z.record(z.any()).optional()
});

export const sspConnectionsRouter = Router();

sspConnectionsRouter.get("/", asyncHandler(async (req, res) => {
  const { page, pageSize, skip } = parsePagination(req.query);
  const [data, total] = await Promise.all([
    prisma.sspConnection.findMany({
      skip,
      take: pageSize,
      include: { _count: { select: { demandRoutes: true, pubmaticMappings: true } } },
      orderBy: { updatedAt: "desc" }
    }),
    prisma.sspConnection.count()
  ]);
  res.json({ data, pagination: { page, pageSize, total } });
}));

sspConnectionsRouter.post("/", asyncHandler(async (req, res) => {
  const body = parseWithSchema(connectionSchema, req.body);
  const connection = await prisma.sspConnection.create({ data: body });
  res.status(201).json({ data: connection });
}));

sspConnectionsRouter.put("/:id", asyncHandler(async (req, res) => {
  const body = parseWithSchema(connectionSchema.partial(), req.body);
  const connection = await prisma.sspConnection.update({ where: { id: paramAsString(req.params.id) }, data: body });
  res.json({ data: connection });
}));

sspConnectionsRouter.delete("/:id", asyncHandler(async (req, res) => {
  await prisma.sspConnection.delete({ where: { id: paramAsString(req.params.id) } });
  res.status(204).send();
}));
