import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../../config/env";
import { asyncHandler } from "../../lib/async-handler";
import { ApiError, parseWithSchema } from "../../lib/http";
import { prisma } from "../../lib/prisma";
import { authenticate } from "../../middleware/authenticate";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8)
});

export const authRouter = Router();

authRouter.post("/login", asyncHandler(async (req, res) => {
  const body = parseWithSchema(loginSchema, req.body);
  const user = await prisma.user.findUnique({ where: { email: body.email } });

  if (!user || user.status !== "ACTIVE" || !(await bcrypt.compare(body.password, user.passwordHash))) {
    throw new ApiError(401, "Invalid credentials");
  }

  const token = jwt.sign(
    { userId: user.id, organizationId: user.organizationId, role: user.role },
    env.JWT_SECRET,
    { expiresIn: "8h" }
  );

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      organizationId: user.organizationId
    }
  });
}));

authRouter.get("/me", authenticate, asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.auth!.userId } });
  if (!user) {
    throw new ApiError(404, "User not found");
  }
  res.json({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    organizationId: user.organizationId
  });
}));
