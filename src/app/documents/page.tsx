import AppShell from "@/components/layout/app-shell";
import { Files } from "lucide-react";

export default function DocumentsPage() {
  return (
    <AppShell>
      <p className="accent text-xs tracking-widest mb-3">DOCUMENT INTELLIGENCE</p>
      <h1 className="text-3xl font-bold">EvidenceOS</h1>
      <p className="muted mt-2 mb-8">Trade documentation and evidence management.</p>
      <div className="panel text-center py-16">
        <Files size={40} className="accent mx-auto mb-5"/>
        <h2 className="text-xl font-semibold">Document infrastructure</h2>
        <p className="muted mt-3">Document upload, extraction and verification are planned for the next milestones.</p>
      </div>
    </AppShell>
  );
}
