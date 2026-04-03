import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ path: process.cwd() + "/../../.env" });
dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(3001),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(8),
  ADMIN_EMAIL: z.string().email().default("admin@example.com"),
  ADMIN_PASSWORD: z.string().min(8).default("ChangeMe123!"),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  PUBMATIC_BASE_URL: z.string().url().default("https://api.pubmatic.example"),
  PUBMATIC_API_KEY: z.string().min(1).default("mock-pubmatic-key"),
  MEDIAOCEAN_BASE_URL: z.string().url().default("https://api.mediaocean.example"),
  MEDIAOCEAN_CLIENT_ID: z.string().min(1).default("mock-mediaocean-client"),
  MEDIAOCEAN_CLIENT_SECRET: z.string().min(1).default("mock-mediaocean-secret")
});

export const env = envSchema.parse(process.env);
