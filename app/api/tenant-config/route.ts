import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireTenant, apiHandler } from "@/lib/api";

export const GET = apiHandler(async (req) => {
  const tenantId = requireTenant(req);
  const config = await prisma.tenantConfig.findFirst({ where: { id: tenantId } });
  return NextResponse.json(config ?? {
    id: tenantId,
    afa_exempt_ceiling_default: 1500000,
    afa_exempt_ceiling_specified: 10000000,
    dunning_schedule: [1, 3, 5, 7],
    max_dunning_attempts: 4,
    grace_period_days: 7,
    notification_email: null,
    supplier_gstin: null,
    supplier_state_code: null,
    lut_active: false,
  });
});

export const PUT = apiHandler(async (req) => {
  const tenantId = requireTenant(req);
  const body = await req.json();

  const config = await prisma.tenantConfig.upsert({
    where: { id: tenantId },
    update: {
      afa_exempt_ceiling_default: body.afa_exempt_ceiling_default,
      afa_exempt_ceiling_specified: body.afa_exempt_ceiling_specified,
      dunning_schedule: body.dunning_schedule,
      max_dunning_attempts: body.max_dunning_attempts,
      grace_period_days: body.grace_period_days,
      notification_email: body.notification_email ?? null,
      supplier_gstin: body.supplier_gstin ?? null,
      supplier_state_code: body.supplier_state_code ?? null,
      lut_active: body.lut_active ?? false,
    },
    create: {
      id: tenantId,
      afa_exempt_ceiling_default: body.afa_exempt_ceiling_default ?? 1500000,
      afa_exempt_ceiling_specified: body.afa_exempt_ceiling_specified ?? 10000000,
      dunning_schedule: body.dunning_schedule ?? [1, 3, 5, 7],
      max_dunning_attempts: body.max_dunning_attempts ?? 4,
      grace_period_days: body.grace_period_days ?? 7,
      notification_email: body.notification_email ?? null,
      supplier_gstin: body.supplier_gstin ?? null,
      supplier_state_code: body.supplier_state_code ?? null,
      lut_active: body.lut_active ?? false,
    },
  });
  return NextResponse.json(config);
});
