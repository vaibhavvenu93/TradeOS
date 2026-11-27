"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/layout/app-shell";
import { saveTrade, type TradeDirection } from "@/lib/trades";

export default function TradeWorkspace({
  direction
}: { direction: TradeDirection }) {
  const router = useRouter();
  const title = direction === "export" ? "Export" : "Import";
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = Number(form.get("value"));
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter a valid positive trade value.");
      return;
    }
    const origin = String(form.get("origin")).trim();
    const destination = String(form.get("destination")).trim();
    if (origin.toLowerCase() === destination.toLowerCase()) {
      setError("Origin and destination must be different.");
      return;
    }
    try {
      saveTrade({
        id: crypto.randomUUID(),
        direction,
        company: String(form.get("company")).trim(),
        product: String(form.get("product")).trim(),
        origin,
        destination,
        value,
        currency: String(form.get("currency")),
        status: "Draft",
        createdAt: new Date().toISOString()
      });
      router.push("/dashboard");
    } catch {
      setError("Unable to save this case in browser storage.");
    }
  }

  return (
    <AppShell>
      <p className="accent text-xs tracking-widest mb-3">TRADE EXECUTION</p>
      <h1 className="text-3xl font-bold">{title} Workspace</h1>
      <p className="muted mt-2 mb-8">
        Register a new cross-border trade transaction.
      </p>
      <form onSubmit={submit} className="panel max-w-4xl">
        <h2 className="text-xl font-semibold mb-6">Create trade case</h2>
        <div className="grid md:grid-cols-2 gap-5">
          {[
            ["company","Company name","Legal business name"],
            ["product","Product description","Goods being traded"],
            ["origin","Origin country","e.g. India"],
            ["destination","Destination country","e.g. Germany"]
          ].map(([name,label,placeholder]) => (
            <label key={name} className="text-sm">
              {label}
              <input name={name} required pattern=".*\S.*"
                placeholder={placeholder} className="field mt-2"/>
            </label>
          ))}
          <label className="text-sm">
            Trade value
            <input name="value" type="number" min="0.01"
              step="0.01" required className="field mt-2"/>
          </label>
          <label className="text-sm">
            Currency
            <select name="currency" className="field mt-2">
              {["USD","EUR","GBP","INR","AED","SGD","JPY"].map(c => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        {error && <p role="alert" className="text-red-400 mt-4">{error}</p>}
        <div className="mt-8 border-t border-[#243244] pt-6">
          <button type="submit" className="btn-primary">
            Create {title.toLowerCase()} case
          </button>
          <p className="muted text-xs mt-4">
            Saved locally in this browser. No regulatory checks are performed yet.
          </p>
        </div>
      </form>
    </AppShell>
  );
}
