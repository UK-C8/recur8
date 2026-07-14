import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { randomUUID } from "crypto";

const PRODUCT_CATEGORIES: Record<string, string> = {
  "LucidCarat": "Diamond Grading SaaS",
  "Sentinel8": "Security Monitoring",
  "Voice Receptionist": "AI Telephony",
  "SiteScore / RAG": "SEO Intelligence",
};

const PRODUCT_PRICING: Record<string, string> = {
  "LucidCarat": "Per-certificate pricing, monthly billing",
  "Sentinel8": "Per-seat per-month",
  "Voice Receptionist": "Per-minute usage + base fee",
  "SiteScore / RAG": "Per-domain, annual or monthly",
};

export async function GET() {
  const fleet = await prisma.fleetProduct.findMany({ orderBy: { onboarded_at: "desc" } });
  return NextResponse.json(fleet);
}

export async function POST(req: NextRequest) {
  let tenantId: string, productName: string, status: string;

  const ct = req.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) {
    const body = await req.json();
    ({ tenantId, productName, status } = body);
  } else {
    const form = await req.formData();
    tenantId = form.get("tenantId") as string;
    productName = form.get("productName") as string;
    status = (form.get("status") as string) ?? "test";
  }

  if (!tenantId || !productName) {
    return NextResponse.json({ error: "tenantId and productName required" }, { status: 400 });
  }

  const fleet = await prisma.fleetProduct.upsert({
    where: { tenant_id: tenantId },
    create: {
      id: randomUUID(),
      tenant_id: tenantId,
      product_name: productName,
      category: PRODUCT_CATEGORIES[productName] ?? "Other",
      status: status ?? "test",
      pricing_note: PRODUCT_PRICING[productName] ?? null,
    },
    update: {
      product_name: productName,
      category: PRODUCT_CATEGORIES[productName] ?? "Other",
      status: status ?? "test",
      pricing_note: PRODUCT_PRICING[productName] ?? null,
    },
  });

  // Redirect back to fleet page if form POST
  if (!ct.includes("application/json")) {
    return NextResponse.redirect(new URL("/fleet", req.url));
  }
  return NextResponse.json(fleet);
}
