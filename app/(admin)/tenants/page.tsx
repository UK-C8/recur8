import { prisma } from "@/lib/prisma";
import Link from "next/link";

export const revalidate = 0;

async function createTenant(form: FormData) {
  "use server";
  const name = form.get("name") as string;
  if (!name) return;
  await prisma.tenant.create({ data: { name } });
}

export default async function TenantsPage() {
  const tenants = await prisma.tenant.findMany({ orderBy: { created_at: "asc" } });

  return (
    <div>
      <h1 className="text-xl font-bold mb-6">Tenants</h1>

      <form action={createTenant} className="mb-8 flex gap-2">
        <input
          name="name"
          placeholder="Tenant name"
          required
          className="border border-gray-300 rounded px-3 py-2 text-sm flex-1 max-w-xs"
        />
        <button type="submit" className="bg-gray-900 text-white px-4 py-2 rounded text-sm">
          Create
        </button>
      </form>

      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="border-b border-gray-200 text-left text-gray-500">
            <th className="pb-2 font-medium">Name</th>
            <th className="pb-2 font-medium">ID</th>
            <th className="pb-2 font-medium">Created</th>
            <th className="pb-2 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          {tenants.map((t) => (
            <tr key={t.id} className="border-b border-gray-100">
              <td className="py-2 font-medium">{t.name}</td>
              <td className="py-2 font-mono text-xs text-gray-400">{t.id}</td>
              <td className="py-2 text-gray-500">{t.created_at.toISOString().slice(0, 10)}</td>
              <td className="py-2">
                <Link href={`/plans?tenantId=${t.id}`} className="text-blue-600 hover:underline text-xs mr-3">
                  Plans
                </Link>
                <Link href={`/customers?tenantId=${t.id}`} className="text-blue-600 hover:underline text-xs">
                  Customers
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
