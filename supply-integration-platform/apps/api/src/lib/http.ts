import { ZodTypeAny } from "zod";

export class ApiError extends Error {
  statusCode: number;
  details?: unknown;

  constructor(statusCode: number, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function parseWithSchema<T>(schema: ZodTypeAny, data: T) {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new ApiError(400, "Validation error", result.error.flatten());
  }
  return result.data;
}

export function parsePagination(query: Record<string, unknown>) {
  const page = Number(query.page ?? 1);
  const pageSize = Math.min(Number(query.pageSize ?? 20), 100);
  return {
    page: Number.isFinite(page) && page > 0 ? page : 1,
    pageSize: Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 20,
    skip: (Math.max(page, 1) - 1) * Math.max(pageSize, 1)
  };
}
