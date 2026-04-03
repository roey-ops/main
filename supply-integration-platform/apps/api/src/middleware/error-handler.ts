import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { ApiError } from "../lib/http";
import { logger } from "../lib/logger";

export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction) {
  if (error instanceof ApiError) {
    return res.status(error.statusCode).json({
      error: {
        message: error.message,
        details: error.details,
        traceId: req.headers["x-trace-id"] ?? null
      }
    });
  }

  if (error instanceof ZodError) {
    return res.status(400).json({
      error: {
        message: "Validation error",
        details: error.flatten(),
        traceId: req.headers["x-trace-id"] ?? null
      }
    });
  }

  logger.error({ error }, "Unhandled error");
  return res.status(500).json({
    error: {
      message: "Internal server error",
      traceId: req.headers["x-trace-id"] ?? null
    }
  });
}
