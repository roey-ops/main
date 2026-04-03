import { Router } from "express";
import { PlacementType, Status } from "@prisma/client";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { parsePagination, parseWithSchema } from "../../lib/http";
import { prisma } from "../../lib/prisma";
import { paramAsString } from "../../lib/params";

const placementSchema = z.object({
  organizationId: z.string().cuid(),
  propertyId: z.string().cuid(),
  supplySourceId: z.string().cuid(),
  name: z.string().min(2),
  code: z.string().min(2),
  externalPlacementId: z.string().optional(),
  status: z.nativeEnum(Status).default(Status.ACTIVE),
  type: z.nativeEnum(PlacementType),
  format: z.string().min(2),
  width: z.number().int().optional(),
  height: z.number().int().optional(),
  floorCpm: z.number().nonnegative().optional(),
  currency: z.string().default("USD"),
  metadata: z.record(z.any()).optional()
});

export const placementsRouter = Router();

placementsRouter.get("/", asyncHandler(async (req, res) => {
  const { page, pageSize, skip } = parsePagination(req.query);
  const [data, total] = await Promise.all([
    prisma.placement.findMany({
      skip,
      take: pageSize,
      include: {
        property: true,
        supplySource: true,
        pubmaticMappings: true,
        demandRoutes: { orderBy: { priority: "asc" } }
      },
      orderBy: { updatedAt: "desc" }
    }),
    prisma.placement.count()
  ]);
  res.json({ data, pagination: { page, pageSize, total } });
}));

placementsRouter.post("/", asyncHandler(async (req, res) => {
  const body = parseWithSchema(placementSchema, req.body);
  const placement = await prisma.placement.create({
    data: {
      ...body,
      floorCpm: body.floorCpm
    }
  });
  res.status(201).json({ data: placement });
}));

placementsRouter.put("/:id", asyncHandler(async (req, res) => {
  const body = parseWithSchema(placementSchema.partial(), req.body);
  const placement = await prisma.placement.update({
    where: { id: paramAsString(req.params.id) },
    data: { ...body, floorCpm: body.floorCpm }
  });
  res.json({ data: placement });
}));

placementsRouter.delete("/:id", asyncHandler(async (req, res) => {
  await prisma.placement.delete({ where: { id: paramAsString(req.params.id) } });
  res.status(204).send();
}));
