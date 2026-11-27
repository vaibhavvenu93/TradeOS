export type TradeDirection = "export" | "import";

export interface TradeCase {
  id: string;
  direction: TradeDirection;
  company: string;
  product: string;
  origin: string;
  destination: string;
  value: number;
  currency: string;
  status: "Draft";
  createdAt: string;
}

const KEY = "tradeos-cases-v1";

export function getTrades(): TradeCase[] {
  if (typeof window === "undefined") return [];
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function saveTrade(trade: TradeCase) {
  localStorage.setItem(KEY, JSON.stringify([...getTrades(), trade]));
  window.dispatchEvent(new Event("tradeos-updated"));
}
