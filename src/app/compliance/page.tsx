import AppShell from "@/components/layout/app-shell";
import { ShieldCheck } from "lucide-react";

export default function CompliancePage() {
  return (
    <AppShell>
      <p className="accent text-xs tracking-widest mb-3">REGULATORY INTELLIGENCE</p>
      <h1 className="text-3xl font-bold">ComplianceOS</h1>
      <p className="muted mt-2 mb-8">Trade compliance and regulatory readiness.</p>
      <div className="grid md:grid-cols-2 gap-4">
        {["HS Code Classification","Duties and Tariffs",
          "Regulatory Requirements","Risk Assessment"].map(item => (
          <div key={item} className="panel">
            <ShieldCheck className="accent mb-4"/>
            <h2 className="font-semibold">{item}</h2>
            <p className="muted text-sm mt-3">Planned module - not connected.</p>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
