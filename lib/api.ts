import { NextRequest, NextResponse } from "next/server";

export function getTenantId(req: NextRequest): string | null {
  return req.headers.get("x-tenant-id");
}

export function requireTenant(req: NextRequest): string {
  const id = getTenantId(req);
  if (!id) throw new ApiError(401, "x-tenant-id header required");
  return id;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function apiHandler(
  fn: (req: NextRequest, ctx: { params: Promise<Record<string, string>> }) => Promise<NextResponse>
) {
  return async (req: NextRequest, ctx: { params: Promise<Record<string, string>> }) => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) {
        return NextResponse.json({ error: err.message }, { status: err.status });
      }
      console.error(err);
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
  };
}
