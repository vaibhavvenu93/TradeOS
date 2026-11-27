import AppShell from "@/components/layout/app-shell";

export default function SettingsPage() {
  return (
    <AppShell>
      <h1 className="text-3xl font-bold mb-8">Settings</h1>
      <div className="panel max-w-3xl">
        <h2 className="text-xl font-semibold mb-6">System configuration</h2>
        {[
          ["Application","TradeOS"],
          ["Version","0.1.0"],
          ["Storage","Browser local storage"],
          ["Authentication","Not configured"],
          ["Database","Not connected"],
          ["AI provider","Not connected"],
          ["Trade data APIs","Not connected"]
        ].map(([key,value]) => (
          <div key={key} className="flex justify-between gap-4
            py-4 border-b border-[#243244] text-sm">
            <span className="muted">{key}</span>
            <span>{value}</span>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
