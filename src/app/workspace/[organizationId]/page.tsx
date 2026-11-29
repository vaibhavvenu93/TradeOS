import { Suspense } from "react";
import { connection } from "next/server";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import SignOut from "@/components/auth/sign-out";

import {
  Globe2,
  LayoutDashboard,
  Building2,
  Factory,
  Package,
  Ship,
  ShieldCheck,
  Files,
  Leaf,
  History,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Activity,
  Users
} from "lucide-react";

type Props = {
  params: Promise<{
    organizationId: string;
  }>;
};

async function OrganizationContent({ params }: Props) {
  await connection();

  const { organizationId } = await params;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(organizationId)) {
    notFound();
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError
  } = await supabase.auth.getUser();

  if (authError || !user) redirect("/login");

  const { data: org, error: orgError } = await supabase
    .from("organizations")
    .select("*")
    .eq("id", organizationId)
    .maybeSingle();

  if (orgError) {
    return <div className="p-8">Unable to load organisation.</div>;
  }

  if (!org) notFound();

  const [
    membership,
    installations,
    products,
    trades,
    audit,
    recentActivity,
    jurisdiction
  ] = await Promise.all([
    supabase
      .from("organization_members")
      .select("role")
      .eq("organization_id", organizationId)
      .eq("user_id", user.id)
      .maybeSingle(),

    supabase
      .from("installations")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId),

    supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId),

    supabase
      .from("trade_cases")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId),

    supabase
      .from("audit_events")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId),

    supabase
      .from("audit_events")
      .select("id,event_type,entity_type,created_at")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false })
      .limit(5),

    supabase
      .from("jurisdictions")
      .select("name")
      .eq("code", org.country_code)
      .maybeSingle()
  ]);

  if (
    membership.error ||
    installations.error ||
    products.error ||
    trades.error ||
    audit.error ||
    recentActivity.error ||
    jurisdiction.error
  ) {
    return (
      <div className="p-8">
        <p className="text-red-400">
          Unable to load organisation metrics.
        </p>
        <Link href="/workspace" className="accent">
          Return to organisations
        </Link>
      </div>
    );
  }

  if (!membership.data) notFound();

  const orgType =
    org.organization_type === "consultant"
      ? "Professional"
      : org.organization_type === "exporter"
        ? "Exporter"
        : "Importer";

  const navItems = [
    { name: "Mission Control", icon: LayoutDashboard },
    { name: "Company Identity", icon: Building2 },
    { name: "Manufacturing", icon: Factory },
    { name: "Product Catalogue", icon: Package },
    { name: "Trade Cases", icon: Ship },
    { name: "ComplianceOS", icon: ShieldCheck },
    { name: "EvidenceOS", icon: Files },
    { name: "CBAM Intelligence", icon: Leaf },
    { name: "Team Management", icon: Users },
    { name: "Activity Ledger", icon: History }
  ];

  const metrics = [
    {
      label: "Manufacturing installations",
      value: installations.count ?? 0,
      icon: Factory
    },
    {
      label: "Industrial products",
      value: products.count ?? 0,
      icon: Package
    },
    {
      label: "Trade cases",
      value: trades.count ?? 0,
      icon: Ship
    },
    {
      label: "Recorded audit events",
      value: audit.count ?? 0,
      icon: Activity
    }
  ];

  const milestones = [
    {
      name: "Organisation registered",
      done: true
    },
    {
      name: "Company legal identity recorded",
      done: Boolean(org.legal_name && org.registration_number)
    },
    {
      name: "Manufacturing installation registered",
      done: (installations.count ?? 0) > 0
    },
    {
      name: "Industrial product registered",
      done: (products.count ?? 0) > 0
    },
    {
      name: "First trade case created",
      done: (trades.count ?? 0) > 0
    }
  ];

  const completed = milestones.filter(item => item.done).length;

  return (
    <div className="min-h-screen lg:flex">

      <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-[#243244] p-5">

        <Link href="/" className="flex items-center gap-3 mb-8">
          <Globe2 className="accent" size={30}/>
          <span className="text-xl font-bold">TradeOS</span>
        </Link>

        <div className="panel p-4 mb-8">
          <p className="text-xs accent uppercase tracking-widest">
            {orgType} workspace
          </p>
          <h2 className="font-bold mt-2">{org.name}</h2>
          <p className="muted text-xs mt-2">
            {jurisdiction.data?.name ?? org.country_code}
          </p>
        </div>

        <nav className="space-y-2">
  {navItems.map((item, index) => {
    const routes: Record<number, string> = {
      0: "",
      1: "/company",
      2: "/manufacturing",
      3: "/products",
      4: "/trade-cases"
    };

    if (index in routes) {
      return (
        <Link
          key={item.name}
          href={`/workspace/${organizationId}${routes[index]}`}
          className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm ${
            index === 0
              ? "bg-[#16352f] text-[#43d5b1]"
              : "muted hover:bg-white/5 hover:text-white"
          }`}
        >
          <item.icon size={17}/>
          <span className="flex-1">{item.name}</span>
        </Link>
      );
    }

    return (
      <div
        key={item.name}
        className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm muted"
      >
        <item.icon size={17}/>
        <span className="flex-1">{item.name}</span>
        <span className="text-[9px] uppercase">Planned</span>
      </div>
    );
  })}
</nav>

        <Link
          href="/workspace"
          className="flex items-center gap-2 muted text-sm mt-10"
        >
          <ArrowLeft size={16}/>
          Switch organisation
        </Link>

      </aside>

      <main className="flex-1 min-w-0 p-5 md:p-10">

        <header className="flex flex-wrap justify-between items-center gap-4 mb-10">
          <div>
            <p className="accent text-xs tracking-widest">
              ORGANISATION / OVERVIEW
            </p>
            <h1 className="text-3xl md:text-4xl font-bold mt-3">
              Mission Control
            </h1>
            <p className="muted mt-3">
              {org.name} - Industrial trade operations
            </p>
          </div>

          <div className="flex items-center gap-4">
            <span className="panel px-4 py-2 text-sm capitalize">
              {membership.data.role}
            </span>
            <SignOut/>
          </div>
        </header>

        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">

          {metrics.map(metric => (
            <div key={metric.label} className="panel p-5">
              <metric.icon size={22} className="accent mb-5"/>
              <p className="muted text-xs">{metric.label}</p>
              <p className="text-3xl font-bold mt-2">
                {metric.value}
              </p>
              <p className="text-xs accent mt-3">
                Database connected
              </p>
            </div>
          ))}

        </div>

        <div className="grid xl:grid-cols-2 gap-5 mt-8">

          <section className="panel p-6">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold">
                Industrial identity
              </h2>
              <span className="accent text-sm">
                {completed}/{milestones.length}
              </span>
            </div>

            <p className="muted text-sm mt-2">
              Organisation setup milestones, not compliance approval.
            </p>

            <div className="h-2 bg-[#243244] rounded-full mt-5 overflow-hidden">
              <div
                className="h-full bg-[#43d5b1] rounded-full"
                style={{
                  width: `${completed / milestones.length * 100}%`
                }}
              />
            </div>

            <div className="space-y-4 mt-6">
              {milestones.map(item => (
                <div
                  key={item.name}
                  className="flex items-center gap-3 text-sm"
                >
                  {item.done ? (
                    <CheckCircle2 className="accent" size={18}/>
                  ) : (
                    <Circle className="muted" size={18}/>
                  )}
                  <span>{item.name}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="panel p-6">
            <h2 className="text-lg font-bold">
              Organisation profile
            </h2>

            <div className="space-y-4 mt-6 text-sm">
              {[
                ["Organisation", org.name],
                ["Legal entity", org.legal_name || "Not recorded"],
                ["Country", jurisdiction.data?.name ?? org.country_code],
                ["Workspace type", orgType],
                ["Registration", org.registration_number || "Not recorded"],
                ["Your access", membership.data.role]
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex justify-between gap-4 border-b border-[#243244] pb-3"
                >
                  <span className="muted">{label}</span>
                  <span className="text-right capitalize">{value}</span>
                </div>
              ))}
            </div>
          </section>

        </div>

        <section className="panel p-6 mt-8">

          <h2 className="text-lg font-bold">Recent activity</h2>
          <p className="muted text-sm mt-2">
            Recorded events for this organisation.
          </p>

          <div className="mt-6 space-y-3">
            {recentActivity.data?.length ? (
              recentActivity.data.map(event => (
                <div
                  key={event.id}
                  className="flex flex-wrap items-center gap-4 border-b border-[#243244] pb-4"
                >
                  <Activity size={18} className="accent"/>

                  <div className="flex-1">
                    <p className="text-sm">
                      {event.event_type.replaceAll(".", " ")}
                    </p>
                    <p className="muted text-xs mt-1">
                      {event.entity_type}
                    </p>
                  </div>

                  <span className="muted text-xs">
                    {new Date(event.created_at).toLocaleString("en-GB", {
                      timeZone: "UTC"
                    })} UTC
                  </span>
                </div>
              ))
            ) : (
              <p className="muted text-sm">
                No recorded activity yet.
              </p>
            )}
          </div>

        </section>

        <section className="panel p-6 mt-8">
          <div className="flex items-center gap-3">
            <ShieldCheck size={22} className="accent"/>
            <h2 className="font-bold">
              Regulatory intelligence
            </h2>
          </div>
          <p className="muted text-sm mt-3">
            Regulatory coverage is currently under research.
            No compliance determination has been made.
          </p>
          <div className="flex items-center gap-2 accent text-sm mt-4">
            Regulatory intelligence is the next implementation
            <ArrowRight size={16}/>
          </div>
        </section>

      </main>
    </div>
  );
}

export default function OrganizationPage(props: Props) {
  return (
    <Suspense fallback={<div className="p-8">Loading organisation...</div>}>
      <OrganizationContent {...props}/>
    </Suspense>
  );
}


