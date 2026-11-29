import { Suspense } from "react";
import { connection } from "next/server";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import IndustrialWorkspace from "@/components/industrial/industrial-workspace";

type Props = {
  params: Promise<{
    organizationId: string;
    module: string;
  }>;
};

async function ModuleContent({ params }: Props) {
  await connection();

  const { organizationId, module } = await params;

  if (!["company", "manufacturing", "products"].includes(module)) {
    notFound();
  }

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
    return <div className="p-8">Unable to load workspace access.</div>;
  }

  if (!organization.data || !membership.data) notFound();

  const [
    countries,
    industries,
    installations,
    products,
    registrations
  ] = await Promise.all([
    supabase.from("jurisdictions")
      .select("code,name")
      .eq("jurisdiction_type", "country")
      .eq("active", true)
      .order("name"),

    supabase.from("industries")
      .select("code,name,active")
      .order("name"),

    supabase.from("installations")
      .select("*")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false }),

    supabase.from("products")
      .select("*")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false }),

    supabase.from("organization_registrations")
      .select("*")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false })
  ]);

  const results = [
    countries, industries, installations,
    products, registrations
  ];

  if (results.some(result => result.error)) {
    return (
      <div className="p-8 text-red-400">
        Unable to load industrial records. Please try again.
      </div>
    );
  }

  return (
    <IndustrialWorkspace
      organizationId={organizationId}
      module={module}
      organization={organization.data}
      role={membership.data.role}
      countries={countries.data ?? []}
      industries={industries.data ?? []}
      installations={installations.data ?? []}
      products={products.data ?? []}
      registrations={registrations.data ?? []}
    />
  );
}

export default function IndustrialModulePage(props: Props) {
  return (
    <Suspense fallback={<div className="p-8">Loading industrial workspace...</div>}>
      <ModuleContent {...props}/>
    </Suspense>
  );
}
