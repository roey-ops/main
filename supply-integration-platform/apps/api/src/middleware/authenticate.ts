import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { UserRole } from "@prisma/client";
import { env } from "../config/env";
import { ApiError } from "../lib/http";

type TokenPayload = {
  userId: string;
  organizationId: string | null;
  role: UserRole;
};

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next(new ApiError(401, "Missing bearer token"));
  }

  try {
    const payload = jwt.verify(header.slice(7), env.JWT_SECRET) as TokenPayload;
    req.auth = payload;
    return next();
  } catch {
    return next(new ApiError(401, "Invalid token"));
  }
}

export function authorize(roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(new ApiError(401, "Authentication required"));
    }
    if (!roles.includes(req.auth.role)) {
      return next(new ApiError(403, "Forbidden"));
    }
    return next();
  };
}
