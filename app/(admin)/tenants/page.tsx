import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { revalidatePath } from "next/cache";

export const revalidate = 0;

async function createTenant(form: FormData) {
  "use server";
  const name = form.get("name") as string;
  if (!name) return;
  await prisma.tenant.create({ data: { name } });
  revalidatePath("/tenants");
}

export default async function TenantsPage() {
  const tenants = await prisma.tenant.findMany({ orderBy: { created_at: "asc" } });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Tenants</h1>
          <p className="page-subtitle">{tenants.length} workspace{tenants.length !== 1 ? "s" : ""}</p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: "20px", padding: "20px" }}>
        <p style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--text-secondary)", marginBottom: "10px" }}>New workspace</p>
        <form action={createTenant} style={{ display: "flex", gap: "8px" }}>
          <input name="name" placeholder="Workspace name" required className="form-input" style={{ maxWidth: "300px" }} />
          <button type="submit" className="btn btn-primary">Create</button>
        </form>
      </div>

      <div className="card">
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>ID</th>
                <th>Created</th>
                <th>Quick links</th>
              </tr>
            </thead>
            <tbody>
              {tenants.length === 0 ? (
                <tr><td colSpan={4}><div className="empty-state">No tenants yet — create one above.</div></td></tr>
              ) : tenants.map((t) => (
                <tr key={t.id}>
                  <td style={{ fontWeight: 600 }}>{t.name}</td>
                  <td><span className="text-mono">{t.id}</span></td>
                  <td className="text-secondary">{t.created_at.toISOString().slice(0, 10)}</td>
                  <td>
                    <div style={{ display: "flex", gap: "16px" }}>
                      <Link href={`/plans?tenantId=${t.id}`} className="table-link">Plans</Link>
                      <Link href={`/customers?tenantId=${t.id}`} className="table-link">Customers</Link>
                      <Link href={`/subscriptions?tenantId=${t.id}`} className="table-link">Subscriptions</Link>
                      <Link href={`/tenant-config?tenantId=${t.id}`} className="table-link">Config</Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
