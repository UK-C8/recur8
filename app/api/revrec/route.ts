import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildRevrecSchedule, CSV_HEADER, scheduleToCSVRow } from "@/lib/revrec";

export async function GET(req: NextRequest) {
  const tenantId = req.nextUrl.searchParams.get("tenantId");
  const format = req.nextUrl.searchParams.get("format");
  if (!tenantId) return NextResponse.json({ error: "tenantId required" }, { status: 400 });

  const schedules = await prisma.revrecSchedule.findMany({
    where: { tenant_id: tenantId },
    orderBy: { period_start: "desc" },
  });

  if (format === "csv") {
    const rows = [CSV_HEADER, ...schedules.map(scheduleToCSVRow)].join("\n");
    return new NextResponse(rows, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="revrec-${tenantId}.csv"`,
      },
    });
  }

  return NextResponse.json(schedules);
}

export async function POST(req: NextRequest) {
  const { invoiceId } = await req.json();
  if (!invoiceId) return NextResponse.json({ error: "invoiceId required" }, { status: 400 });
  const schedule = await buildRevrecSchedule(invoiceId);
  return NextResponse.json(schedule);
}
