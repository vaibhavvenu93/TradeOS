"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight, ArrowDownLeft, Globe2, Plus, Files
} from "lucide-react";
import AppShell from "@/components/layout/app-shell";
import { getTrades, type TradeCase } from "@/lib/trades";

export default function Dashboard() {
  const [trades, setTrades] = useState<TradeCase[]>([]);

  useEffect(() => {
    const refresh = () => setTrades(getTrades());
    refresh();
    window.addEventListener("tradeos-updated", refresh);
    return () => window.removeEventListener("tradeos-updated", refresh);
  }, []);

  const metrics = [
    { label: "Total trade cases", value: trades.length, icon: Globe2 },
    { label: "Export cases", value: trades.filter(t => t.direction === "export").length, icon: ArrowUpRight },
    { label: "Import cases", value: trades.filter(t => t.direction === "import").length, icon: ArrowDownLeft },
    { label: "Draft cases", value: trades.filter(t => t.status === "Draft").length, icon: Files }
  ];

  return (
    <AppShell>
      <div className="flex flex-wrap justify-between gap-4 mb-8">
        <div>
          <p className="accent text-xs tracking-widest mb-3">OVERVIEW</p>
          <h1 className="text-3xl font-bold">Mission Control</h1>
          <p className="muted mt-2">Your global trade operations, in one place.</p>
        </div>
        <Link href="/export" className="btn-primary self-start">
          <Plus size={18}/> New trade
        </Link>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {metrics.map(metric => (
          <div key={metric.label} className="panel">
            <metric.icon className="accent mb-5" size={22}/>
            <p className="muted text-sm">{metric.label}</p>
            <p className="text-3xl font-bold mt-2">{metric.value}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mt-6">
        <div className="panel">
          <h2 className="font-semibold text-lg">Export operations</h2>
          <p className="muted text-sm my-4">
            Create and manage outbound trade cases.
          </p>
          <Link href="/export" className="btn-secondary">Open exports</Link>
        </div>
        <div className="panel">
          <h2 className="font-semibold text-lg">Import operations</h2>
          <p className="muted text-sm my-4">
            Create and manage inbound trade cases.
          </p>
          <Link href="/import" className="btn-secondary">Open imports</Link>
        </div>
      </div>

      <section className="panel mt-6">
        <h2 className="text-lg font-semibold mb-5">Recent trade cases</h2>
        {trades.length === 0 ? (
          <div className="py-12 text-center muted">
            <Globe2 size={38} className="mx-auto mb-4"/>
            <p>No trade cases yet.</p>
            <p className="text-sm mt-2">Create your first import or export case.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="muted">
                <tr>
                  {["Company","Product","Direction","Route","Value","Status"].map(h => (
                    <th key={h} className="p-3 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...trades].reverse().map(t => (
                  <tr key={t.id} className="border-t border-[#243244]">
                    <td className="p-3">{t.company}</td>
                    <td className="p-3">{t.product}</td>
                    <td className="p-3 capitalize">{t.direction}</td>
                    <td className="p-3">{t.origin} - {t.destination}</td>
                    <td className="p-3">{t.currency} {t.value.toLocaleString()}</td>
                    <td className="p-3 accent">{t.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AppShell>
  );
}
