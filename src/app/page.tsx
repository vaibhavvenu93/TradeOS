import Link from "next/link";
import {
  Globe2, ArrowRight, ShieldCheck,
  BrainCircuit, Workflow, FileCheck
} from "lucide-react";

const modules = [
  {
    name: "TradeIQ",
    description: "Understand trade corridors, costs and commercial opportunities.",
    icon: BrainCircuit
  },
  {
    name: "ComplianceOS",
    description: "Organise regulatory requirements and trade compliance.",
    icon: ShieldCheck
  },
  {
    name: "ExecutionOS",
    description: "Manage import and export workflows from a unified workspace.",
    icon: Workflow
  },
  {
    name: "EvidenceOS",
    description: "Build a structured record of documents and trade evidence.",
    icon: FileCheck
  }
];

export default function Home() {
  return (
    <main className="min-h-screen max-w-7xl mx-auto px-6">
      <header className="flex justify-between items-center py-7">
        <div className="flex items-center gap-3">
          <Globe2 size={32} className="accent"/>
          <span className="text-2xl font-bold">TradeOS</span>
        </div>
        <Link href="/workspace" className="btn-secondary text-sm">
          Open workspace <ArrowRight size={16} className="ml-2"/>
        </Link>
      </header>

      <section className="py-24 md:py-32 max-w-4xl">
        <span className="accent text-xs tracking-[0.25em]">
          THE GLOBAL TRADE OPERATING SYSTEM
        </span>
        <h1 className="text-5xl md:text-7xl font-bold
          tracking-tight leading-[1.1] mt-6">
          Global trade.<br/>
          <span className="accent">Without the fragmentation.</span>
        </h1>
        <p className="muted text-lg max-w-2xl mt-8 leading-relaxed">
          One workspace for trade intelligence, compliance,
          documentation and execution. Built for the businesses
          moving goods across borders.
        </p>
        <div className="flex flex-wrap gap-4 mt-10">
          <Link href="/workspace" className="btn-primary">
            Launch TradeOS <ArrowRight size={18}/>
          </Link>
          <Link href="/workspace" className="btn-secondary">
            Access your organisation
          </Link>
        </div>
      </section>

      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pb-20">
        {modules.map(module => (
          <div key={module.name} className="panel">
            <module.icon className="accent mb-6" size={26}/>
            <h2 className="text-lg font-semibold mb-3">{module.name}</h2>
            <p className="muted text-sm leading-relaxed">
              {module.description}
            </p>
            <p className="text-xs muted mt-5">Product roadmap</p>
          </div>
        ))}
      </section>

      <footer className="border-t border-[#243244] py-6
        flex justify-between text-xs muted">
        <span>TradeOS</span>
        <span>Foundation v0.1</span>
      </footer>
    </main>
  );
}

