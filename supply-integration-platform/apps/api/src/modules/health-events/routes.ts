import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { prisma } from "../../lib/prisma";

export const healthEventsRouter = Router();

healthEventsRouter.get("/", asyncHandler(async (_req, res) => {
  const data = await prisma.healthEvent.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  res.json({ data });
}));
