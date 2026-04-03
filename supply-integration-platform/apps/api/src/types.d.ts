import type { UserRole } from "@prisma/client";

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        organizationId: string | null;
        role: UserRole;
      };
    }
  }
}

export {};
