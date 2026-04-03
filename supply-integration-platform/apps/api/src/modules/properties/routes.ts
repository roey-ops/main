import { Router } from "express";
import { PlacementType, Status } from "@prisma/client";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { parsePagination, parseWithSchema } from "../../lib/http";
import { prisma } from "../../lib/prisma";
import { paramAsString } from "../../lib/params";

const propertySchema = z.object({
  organizationId: z.string().cuid(),
  name: z.string().min(2),
  code: z.string().min(2),
  status: z.nativeEnum(Status).default(Status.ACTIVE),
  domain: z.string().optional(),
  appBundle: z.string().optional(),
  platform: z.nativeEnum(PlacementType).default(PlacementType.WEB),
  metadata: z.record(z.any()).optional()
});

export const propertiesRouter = Router();

propertiesRouter.get("/", asyncHandler(async (req, res) => {
  const { page, pageSize, skip } = parsePagination(req.query);
  const [data, total] = await Promise.all([
    prisma.property.findMany({ skip, take: pageSize, orderBy: { createdAt: "desc" } }),
    prisma.property.count()
  ]);
  res.json({ data, pagination: { page, pageSize, total } });
}));

propertiesRouter.post("/", asyncHandler(async (req, res) => {
  const body = parseWithSchema(propertySchema, req.body);
  const property = await prisma.property.create({ data: body });
  res.status(201).json({ data: property });
}));

propertiesRouter.put("/:id", asyncHandler(async (req, res) => {
  const body = parseWithSchema(propertySchema.partial(), req.body);
  const property = await prisma.property.update({ where: { id: paramAsString(req.params.id) }, data: body });
  res.json({ data: property });
}));

propertiesRouter.delete("/:id", asyncHandler(async (req, res) => {
  await prisma.property.delete({ where: { id: paramAsString(req.params.id) } });
  res.status(204).send();
}));
