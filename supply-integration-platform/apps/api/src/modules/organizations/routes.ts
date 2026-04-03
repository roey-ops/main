import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { prisma } from "../../lib/prisma";

export const organizationsRouter = Router();

organizationsRouter.get("/", asyncHandler(async (_req, res) => {
  const organizations = await prisma.organization.findMany({
    include: {
      _count: {
        select: {
          users: true,
          supplySources: true,
          placements: true,
          sspConnections: true
        }
      }
    },
    orderBy: { createdAt: "asc" }
  });
  res.json({ data: organizations });
}));
