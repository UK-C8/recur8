import { prisma } from "./prisma";
import type { PrismaClient } from "@prisma/client";

type TxClient = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

// Every DB write that touches a tenant-scoped table must go through this.
// It sets the Postgres session variable that the RLS policies check.
// NOTE: neondb_owner bypasses RLS (superuser). For enforcement, provision a
// restricted role and use it for the pooled connection — Phase 3 task.
export async function withTenant<T>(
  tenantId: string,
  fn: (tx: TxClient) => Promise<T>
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`SET LOCAL app.current_tenant_id = '${tenantId.replace(/'/g, "''")}'`);
    return fn(tx);
  });
}
