import { Router } from "express";
import { asyncHandler } from "../../lib/async-handler";
import { paramAsString } from "../../lib/params";
import { syncMediaoceanInventory } from "./service";

export const mediaoceanRouter = Router();

mediaoceanRouter.post("/sources/:sourceId/sync", asyncHandler(async (req, res) => {
  const placements = await syncMediaoceanInventory(paramAsString(req.params.sourceId));
  res.json({ data: placements, syncedCount: placements.length });
}));
