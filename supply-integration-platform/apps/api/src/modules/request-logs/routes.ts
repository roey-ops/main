import { Router } from "express";
import { parsePagination } from "../../lib/http";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/async-handler";

export const requestLogsRouter = Router();

requestLogsRouter.get("/", asyncHandler(async (req, res) => {
  const { page, pageSize, skip } = parsePagination(req.query);
  const [data, total] = await Promise.all([
    prisma.requestLog.findMany({
      skip,
      take: pageSize,
      include: { placement: true, demandRoute: true, supplySource: true },
      orderBy: { createdAt: "desc" }
    }),
    prisma.requestLog.count()
  ]);
  res.json({ data, pagination: { page, pageSize, total } });
}));
