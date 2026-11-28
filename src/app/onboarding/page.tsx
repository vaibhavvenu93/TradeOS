"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Factory,
  Warehouse,
  BriefcaseBusiness,
  Globe2,
  ArrowRight
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const types = [
  {
    id: "exporter",
    title: "Exporter",
    description: "Manufacturing, products and export operations.",
    icon: Factory
  },
  {
    id: "importer",
    title: "Importer",
    description: "Suppliers, imports and market obligations.",
    icon: Warehouse
  },
  {
    id: "consultant",
    title: "Professional",
    description: "Client engagements and trade assessments.",
    icon: BriefcaseBusiness
  }
];

type Country = {
  code: string;
  name: string;
};

export default function OnboardingPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [type, setType] = useState("exporter");
  const [country, setCountry] = useState("");
  const [countries, setCountries] = useState<Country[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadCountries() {
      try {
        const supabase = createClient();

        const { data, error } = await supabase
          .from("jurisdictions")
          .select("code, name")
          .eq("jurisdiction_type", "country")
          .eq("active", true)
          .order("name");

        if (error) throw error;
        if (active) setCountries(data || []);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load countries."
          );
        }
      }
    }

    void loadCountries();

    return () => { active = false; };
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      const { data, error } = await supabase.rpc(
        "create_organization",
        {
          p_name: name.trim(),
          p_type: type,
          p_country: country
        }
      );

      if (error) throw error;
      if (!data) throw new Error("Organisation creation failed.");

      router.replace("/workspace");
      router.refresh();

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create organisation."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen p-6 md:p-12">
      <div className="max-w-4xl mx-auto">

        <div className="flex items-center gap-3 mb-12">
          <Globe2 className="accent" size={30}/>
          <span className="text-xl font-bold">TradeOS</span>
        </div>

        <p className="accent text-xs tracking-widest mb-3">
          ORGANISATION SETUP
        </p>

        <h1 className="text-3xl md:text-4xl font-bold">
          Build your trade workspace
        </h1>

        <p className="muted mt-3 mb-10">
          Select the operating model that best describes
          your organisation.
        </p>

        <form onSubmit={submit} className="space-y-8">

          <div className="grid md:grid-cols-3 gap-4">
            {types.map(item => (
              <button
                key={item.id}
                type="button"
                aria-pressed={type === item.id}
                onClick={() => setType(item.id)}
                className={`panel p-6 text-left transition
                  ${type === item.id
                    ? "ring-2 ring-[#43d5b1]"
                    : "hover:bg-white/5"}`}
              >
                <item.icon className="accent mb-5" size={30}/>
                <h2 className="font-bold text-lg">
                  {item.title}
                </h2>
                <p className="muted text-sm mt-3">
                  {item.description}
                </p>
              </button>
            ))}
          </div>

          <div className="panel p-6 space-y-5">
            <div>
              <label htmlFor="company" className="text-sm">
                Organisation name
              </label>
              <input
                id="company"
                className="field w-full mt-2"
                value={name}
                onChange={e => setName(e.target.value)}
                minLength={2}
                required
              />
            </div>

            <div>
              <label htmlFor="country" className="text-sm">
                Country of registration
              </label>
              <select
                id="country"
                className="field w-full mt-2"
                value={country}
                onChange={e => setCountry(e.target.value)}
                required
              >
                <option value="">Select country</option>
                {countries.map(c => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-red-400 text-sm">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || countries.length === 0}
            className="btn-primary flex items-center gap-3
              disabled:opacity-50"
          >
            {loading ? "Creating..." : "Create workspace"}
            <ArrowRight size={18}/>
          </button>
        </form>
      </div>
    </main>
  );
}
