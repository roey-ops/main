import { Router } from "express";
import { Status } from "@prisma/client";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler";
import { parseWithSchema } from "../../lib/http";
import { prisma } from "../../lib/prisma";
import { paramAsString } from "../../lib/params";
import { exportPubmaticMapping } from "./service";

const mappingSchema = z.object({
  placementId: z.string().cuid(),
  sspConnectionId: z.string().cuid(),
  status: z.nativeEnum(Status).default(Status.PENDING),
  pubmaticSiteId: z.string().optional(),
  pubmaticAdUnitId: z.string().optional(),
  pubmaticAdUnitName: z.string().optional(),
  pubmaticPublisherId: z.string().optional()
});

export const pubmaticRouter = Router();

pubmaticRouter.get("/mappings", asyncHandler(async (_req, res) => {
  const data = await prisma.pubmaticMapping.findMany({
    include: { placement: true, sspConnection: true },
    orderBy: { updatedAt: "desc" }
  });
  res.json({ data });
}));

pubmaticRouter.post("/mappings", asyncHandler(async (req, res) => {
  const body = parseWithSchema(mappingSchema, req.body);
  const mapping = await prisma.pubmaticMapping.upsert({
    where: {
      placementId_sspConnectionId: {
        placementId: body.placementId,
        sspConnectionId: body.sspConnectionId
      }
    },
    update: body,
    create: body
  });
  res.status(201).json({ data: mapping });
}));

pubmaticRouter.post("/export/:mappingId", asyncHandler(async (req, res) => {
  const mapping = await exportPubmaticMapping(paramAsString(req.params.mappingId));
  res.json({ data: mapping });
}));
