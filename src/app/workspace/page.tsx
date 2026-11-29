import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Globe2, Building2, ArrowRight } from "lucide-react";
import SignOut from "@/components/auth/sign-out";

async function WorkspaceContent() {
  await connection();
  const supabase = await createClient();

  const { data: { user }, error: authError } =
    await supabase.auth.getUser();

  if (authError || !user) redirect("/login");

  const { data: organizations, error } = await supabase
    .from("organizations")
    .select("id, name, organization_type, country_code")
    .order("created_at");

  if (error) {
    return (
      <div className="p-8">
        <p className="text-red-400">
          Unable to load organisations.
        </p>
        <SignOut/>
      </div>
    );
  }

  if (!organizations?.length) redirect("/onboarding");

  return (
    <main className="min-h-screen p-6 md:p-12">
      <div className="max-w-6xl mx-auto">

        <header className="flex items-center justify-between mb-12">
          <div className="flex items-center gap-3">
            <Globe2 className="accent" size={30}/>
            <span className="text-xl font-bold">TradeOS</span>
          </div>
          <SignOut/>
        </header>

        <p className="accent text-xs tracking-widest mb-3">
          AUTHENTICATED WORKSPACE
        </p>

        <h1 className="text-4xl font-bold">
          Your organisations
        </h1>

        <p className="muted mt-3">
          Signed in as {user.email}
        </p>

        <div className="grid md:grid-cols-3 gap-5 mt-10">
          {organizations.map(org => (
            <Link key={org.id} href={`/workspace/${org.id}`} className="panel p-6 block transition-all hover:border-teal-400 hover:-translate-y-1">
              <Building2 className="accent mb-5" size={28}/>
              <h2 className="text-xl font-bold">{org.name}</h2>
              <p className="muted capitalize mt-2">
                {org.organization_type === "consultant"
                  ? "Professional"
                  : org.organization_type}
              </p>
              <p className="muted text-sm mt-2">
                Country: {org.country_code}
              </p>
              <p className="accent text-xs mt-6">
                Open organisation workspace
              </p>
            </Link>
          ))}
        </div>

        <Link
          href="/onboarding"
          className="btn-secondary inline-flex items-center
            gap-3 mt-8"
        >
          Add organisation <ArrowRight size={16}/>
        </Link>

        <div className="panel p-6 mt-10">
          <h2 className="font-bold">Workspace foundation</h2>
          <p className="muted text-sm mt-3">
            Your organisation is stored in the TradeOS database.
            Industrial product management, trade transactions
            and regulatory modules will be connected next.
          </p>
        </div>
      </div>
    </main>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense fallback={<div className="p-8">Loading workspace...</div>}>
      <WorkspaceContent/>
    </Suspense>
  );
}



