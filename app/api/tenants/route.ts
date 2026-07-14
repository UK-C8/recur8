import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const tenants = await prisma.tenant.findMany({ orderBy: { created_at: "asc" } });
  return NextResponse.json(tenants);
}

export async function POST(req: NextRequest) {
  const { name } = await req.json();
  if (!name) return NextResponse.json({ error: "name required" }, { status: 400 });
  const tenant = await prisma.tenant.create({ data: { name } });
  return NextResponse.json(tenant, { status: 201 });
}
