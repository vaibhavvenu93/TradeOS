import { Suspense } from "react";
import { connection } from "next/server";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Ship, Globe2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import TradeCaseForm from "@/components/trade-cases/trade-case-form";

type Props = {
  params: Promise<{ organizationId: string }>;
};

async function TradeCasesContent({ params }: Props) {
  await connection();

  const { organizationId } = await params;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(organizationId)) {
    notFound();
  }

  const supabase = await createClient();

  const { data: { user }, error: authError } =
    await supabase.auth.getUser();

  if (authError || !user) redirect("/login");

  const [organization, membership] = await Promise.all([
    supabase.from("organizations")
      .select("*")
      .eq("id", organizationId)
      .maybeSingle(),

    supabase.from("organization_members")
      .select("role")
      .eq("organization_id", organizationId)
      .eq("user_id", user.id)
      .maybeSingle()
  ]);

  if (organization.error || membership.error) {
    return <div className="p-8">Unable to load workspace.</div>;
  }

  if (!organization.data || !membership.data) notFound();

  const [trades, products, countries] = await Promise.all([
    supabase.from("trade_cases")
      .select("*")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false }),

    supabase.from("products")
      .select("id,name")
      .eq("organization_id", organizationId)
      .order("name"),

    supabase.from("jurisdictions")
      .select("code,name")
      .eq("jurisdiction_type", "country")
      .eq("active", true)
      .order("name")
  ]);

  if ([trades, products, countries].some(result => result.error)) {
    return <div className="p-8 text-red-400">
      Unable to load trade records.
    </div>;
  }

  const records = trades.data ?? [];
  const countryNames = new Map(
    (countries.data ?? []).map(country => [country.code, country.name])
  );

  const canEdit = ["owner", "admin", "operator"]
    .includes(membership.data.role);

  return (
    <main className="mx-auto min-h-screen max-w-[1600px] p-6 md:p-12">
      <header className="mb-10">
        <Link
          href={`/workspace/${organizationId}`}
          className="mb-8 inline-flex items-center gap-2 text-teal-400"
        >
          <ArrowLeft size={18}/>
          Mission Control
        </Link>

        <p className="mb-3 text-sm uppercase tracking-widest text-teal-400">
          TradeOS / Transaction Engine
        </p>

        <h1 className="text-4xl font-bold md:text-5xl">
          Trade Cases
        </h1>

        <p className="muted mt-3">
          {organization.data.name} - Cross-border transactions
        </p>
      </header>

      <div className="mb-8 grid gap-5 md:grid-cols-3">
        {[
          { label: "Total trade cases", value: records.length },
          { label: "Export transactions", value: records.filter(t => t.direction === "export").length },
          { label: "Import transactions", value: records.filter(t => t.direction === "import").length }
        ].map(metric => (
          <div key={metric.label} className="panel rounded-2xl p-6">
            <Ship className="mb-5 text-teal-400"/>
            <p className="muted">{metric.label}</p>
            <p className="mt-2 text-3xl font-bold">{metric.value}</p>
          </div>
        ))}
      </div>

      <section className="panel mb-8 rounded-2xl p-6">
        <h2 className="mb-6 text-xl font-semibold">
          Transaction register
        </h2>

        {records.length === 0 ? (
          <div className="py-12 text-center">
            <Globe2 className="mx-auto mb-4 text-teal-400" size={36}/>
            <p>No trade cases registered.</p>
            <p className="muted mt-2 text-sm">
              Create your first transaction to get started.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="muted">
                <tr className="border-b border-[#243244]">
                  {["Transaction","Direction","Route","Quantity","Value","Status"].map(label => (
                    <th key={label} className="px-3 py-4 font-medium">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {records.map(trade => (
                  <tr key={trade.id} className="border-b border-[#243244]">
                    <td className="px-3 py-5">
                      <Link
  href={`/workspace/${organizationId}/trade-cases/${trade.id}`}
  className="font-medium text-teal-400 hover:underline"
>
  {trade.title}
</Link>
                      <p className="muted mt-1 text-xs break-all">
                        {trade.reference}
                      </p>
                    </td>
                    <td className="px-3 py-5 capitalize">
                      {trade.direction}
                    </td>
                    <td className="px-3 py-5">
                      {countryNames.get(trade.origin_code) ?? trade.origin_code}
                      {" -> "}
                      {countryNames.get(trade.destination_code) ?? trade.destination_code}
                    </td>
                    <td className="px-3 py-5">
                      {trade.quantity_tonnes ?? "-"} MT
                    </td>
                    <td className="px-3 py-5">
                      {trade.contract_value == null ? "-" :
                        `${trade.currency} ${Number(trade.contract_value).toLocaleString("en-GB")}`}
                    </td>
                    <td className="px-3 py-5">
                      <span className="rounded-full bg-slate-800 px-3 py-1 capitalize text-teal-300">
                        {trade.status.replaceAll("_", " ")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {canEdit && (
        <TradeCaseForm
          organizationId={organizationId}
          products={products.data ?? []}
          countries={countries.data ?? []}
          defaultDirection={organization.data.organization_type === "importer" ? "import" : "export"}
          countryCode={organization.data.country_code}
        />
      )}
    </main>
  );
}

export default function TradeCasesPage(props: Props) {
  return (
    <Suspense fallback={<div className="p-8">Loading trade cases...</div>}>
      <TradeCasesContent {...props}/>
    </Suspense>
  );
}

