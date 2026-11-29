import { Suspense } from "react";
import { connection } from "next/server";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Globe2, Package, Ship } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import TradeLifecycle from "@/components/trade-lifecycle/trade-lifecycle";

type Props = {
  params: Promise<{
    organizationId: string;
    tradeCaseId: string;
  }>;
};

async function TradeCommandCentre({ params }: Props) {
  await connection();

  const { organizationId, tradeCaseId } = await params;

  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (![organizationId, tradeCaseId]
    .every(id => uuidPattern.test(id))) {
    notFound();
  }

  const supabase = await createClient();

  const { data: { user }, error: authError } =
    await supabase.auth.getUser();

  if (authError || !user) redirect("/login");

  const [membership, trade, checkpoints, countries] =
    await Promise.all([
      supabase.from("organization_members")
        .select("role")
        .eq("organization_id", organizationId)
        .eq("user_id", user.id)
        .maybeSingle(),

      supabase.from("trade_cases")
        .select("*")
        .eq("id", tradeCaseId)
        .eq("organization_id", organizationId)
        .maybeSingle(),

      supabase.from("trade_checkpoints")
        .select("*")
        .eq("organization_id", organizationId)
        .eq("trade_case_id", tradeCaseId)
        .order("sequence_number"),

      supabase.from("jurisdictions")
        .select("code,name")
    ]);

  if ([membership, trade, checkpoints, countries]
    .some(result => result.error)) {
    return <div className="p-8 text-red-400">
      Unable to load transaction workspace.
    </div>;
  }

  if (!membership.data || !trade.data) notFound();

  const transaction = trade.data;
  const stages = checkpoints.data ?? [];

  const canEdit = ["owner", "admin", "operator"]
    .includes(membership.data.role);

  const countryNames = new Map(
    (countries.data ?? []).map(c => [c.code, c.name])
  );

  const [product, audit] = await Promise.all([
    transaction.product_id
      ? supabase.from("products")
        .select("name,material_grade,hs_code_candidate,classification_status")
        .eq("id", transaction.product_id)
        .eq("organization_id", organizationId)
        .maybeSingle()
      : Promise.resolve({ data: null, error: null }),

    supabase.from("audit_events")
      .select("id,event_type,entity_type,entity_id,event_data,created_at")
      .eq("organization_id", organizationId)
      .in("entity_id", [tradeCaseId, ...stages.map(c => c.id)])
      .order("created_at", { ascending: false })
      .limit(50)
  ]);

  const route =
    `${countryNames.get(transaction.origin_code) ?? transaction.origin_code} -> ${
      countryNames.get(transaction.destination_code) ?? transaction.destination_code
    }`;

  const metrics = [
    {
      label: "Trade corridor",
      value: route,
      icon: Globe2
    },
    {
      label: "Shipment quantity",
      value: transaction.quantity_tonnes == null
        ? "Not specified"
        : `${transaction.quantity_tonnes} MT`,
      icon: Package
    },
    {
      label: "Contract value",
      value: transaction.contract_value == null
        ? "Not specified"
        : `${transaction.currency} ${Number(transaction.contract_value).toLocaleString("en-GB")}`,
      icon: Ship
    }
  ];

  return (
    <main className="mx-auto min-h-screen max-w-[1600px] p-6 md:p-12">
      <Link
        href={`/workspace/${organizationId}/trade-cases`}
        className="mb-8 inline-flex items-center gap-2 text-teal-400"
      >
        <ArrowLeft size={18}/> Transaction register
      </Link>

      <header className="mb-10">
        <p className="mb-3 text-xs uppercase tracking-widest text-teal-400">
          TradeOS / Trade Command Centre
        </p>

        <div className="flex flex-wrap items-center gap-4">
          <h1 className="text-3xl font-bold md:text-5xl">
            {transaction.title}
          </h1>

          <span className="rounded-full bg-slate-800 px-4 py-2 text-sm capitalize text-teal-300">
            {transaction.status.replaceAll("_", " ")}
          </span>
        </div>

        <p className="muted mt-4 break-all text-sm">
          {transaction.reference}
        </p>
      </header>

      <div className="mb-8 grid gap-5 md:grid-cols-3">
        {metrics.map(metric => (
          <div key={metric.label} className="panel rounded-2xl p-6">
            <metric.icon className="mb-5 text-teal-400"/>
            <p className="muted text-sm">{metric.label}</p>
            <p className="mt-3 text-xl font-semibold">{metric.value}</p>
          </div>
        ))}
      </div>

      <section className="panel mb-8 rounded-2xl p-6">
        <h2 className="mb-6 text-xl font-semibold">
          Commercial and product intelligence
        </h2>

        <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
          {[
            { label: "Product", value: product.error ? "Unavailable" : product.data?.name },
            { label: "Material grade", value: product.data?.material_grade },
            { label: "HS candidate", value: product.data?.hs_code_candidate },
            { label: "Classification status", value: product.data?.classification_status },
            { label: "Counterparty", value: transaction.counterparty_name },
            { label: "Incoterm", value: transaction.incoterm },
            { label: "Expected shipment", value: transaction.expected_shipment_date },
            { label: "Direction", value: transaction.direction }
          ].map(item => (
            <div key={item.label}>
              <p className="muted text-xs">{item.label}</p>
              <p className="mt-2 text-sm font-medium capitalize">
                {item.value ?? "Not specified"}
              </p>
            </div>
          ))}
        </div>
      </section>

      <TradeLifecycle
        organizationId={organizationId}
        tradeCaseId={tradeCaseId}
        checkpoints={stages}
        canEdit={canEdit}
      />

      <section className="panel mt-8 rounded-2xl p-6">
        <h2 className="mb-6 text-xl font-semibold">
          Transaction activity ledger
        </h2>

        {audit.error ? (
          <p className="text-sm text-red-400">
            Unable to load audit history.
          </p>
        ) : !audit.data?.length ? (
          <p className="muted text-sm">No activity recorded yet.</p>
        ) : (
          <div className="space-y-4">
            {audit.data.map(event => {
              const checkpoint = stages.find(c => c.id === event.entity_id);

              return (
                <div
                  key={event.id}
                  className="border-b border-[#243244] pb-4"
                >
                  <div className="flex flex-wrap justify-between gap-2">
                    <p className="text-sm font-medium capitalize">
                      {event.event_type.replaceAll("_", " ").replaceAll(".", " ")}
                    </p>

                    <span className="muted text-xs">
                      {new Date(event.created_at).toISOString().slice(0, 16).replace("T", " ")} UTC
                    </span>
                  </div>

                  {checkpoint && (
                    <p className="muted mt-2 text-xs">
                      {checkpoint.title}
                    </p>
                  )}

                  {event.event_data?.previous_status &&
                    event.event_data?.new_status && (
                      <p className="mt-2 text-xs text-teal-400">
                        {event.event_data.previous_status.replaceAll("_", " ")}
                        {" -> "}
                        {event.event_data.new_status.replaceAll("_", " ")}
                      </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

export default function TradeCommandCentrePage(props: Props) {
  return (
    <Suspense fallback={<div className="p-8">Loading Trade Command Centre...</div>}>
      <TradeCommandCentre {...props}/>
    </Suspense>
  );
}
