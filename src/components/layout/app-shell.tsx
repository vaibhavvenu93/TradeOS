"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Globe2, LayoutDashboard, ArrowUpRight,
  ArrowDownLeft, ShieldCheck, Files,
  Settings, Menu, X
} from "lucide-react";
import { useState } from "react";

const navigation = [
  { name: "Mission Control", href: "/dashboard", icon: LayoutDashboard },
  { name: "Export Workspace", href: "/export", icon: ArrowUpRight },
  { name: "Import Workspace", href: "/import", icon: ArrowDownLeft },
  { name: "ComplianceOS", href: "/compliance", icon: ShieldCheck },
  { name: "EvidenceOS", href: "/documents", icon: Files },
  { name: "Settings", href: "/settings", icon: Settings }
];

export default function AppShell({
  children
}: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen">
      {open && (
        <div
          className="fixed inset-0 bg-black/60 z-30 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64
        bg-[#111c2b] border-r border-[#243244] p-5
        transition-transform md:translate-x-0
        ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <Link href="/" className="flex items-center gap-3 mb-12">
          <Globe2 className="text-[#43d5b1]" size={30}/>
          <div>
            <div className="text-xl font-bold">TradeOS</div>
            <div className="text-[10px] muted tracking-widest">
              GLOBAL TRADE SYSTEM
            </div>
          </div>
        </Link>
        <button className="md:hidden absolute right-3 top-3"
          onClick={() => setOpen(false)} aria-label="Close menu">
          <X size={18}/>
        </button>
        <p className="text-xs muted tracking-widest mb-4">
          WORKSPACE
        </p>
        <nav className="space-y-2">
          {navigation.map(item => {
            const active = pathname === item.href;
            return (
              <Link key={item.href} href={item.href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 p-3 rounded-lg text-sm
                  ${active
                    ? "bg-[#43d5b1]/10 text-[#43d5b1]"
                    : "text-slate-400 hover:bg-white/5"}`}>
                <item.icon size={18}/>
                {item.name}
              </Link>
            );
          })}
        </nav>
        <div className="absolute bottom-6 left-5 right-5
          border-t border-[#243244] pt-5">
          <p className="text-xs accent">FOUNDATION v0.1</p>
          <p className="text-xs muted mt-2">Local workspace</p>
        </div>
      </aside>
      <main className="md:ml-64 min-h-screen">
        <header className="flex items-center gap-4 px-6 py-4
          border-b border-[#243244]">
          <button className="md:hidden" onClick={() => setOpen(true)}
            aria-label="Open menu">
            <Menu size={22}/>
          </button>
          <span className="text-xs muted tracking-widest">
            TRADEOS / OPERATIONS
          </span>
          <span className="ml-auto text-xs accent">
            Local mode
          </span>
        </header>
        <div className="p-5 md:p-8">{children}</div>
      </main>
    </div>
  );
}
