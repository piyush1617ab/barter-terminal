export const BRAND = {
  name: "barter.",
  wordmark: "Barter",
  tagline: "Financial Research & Quantitative Analytics",
  modules: {
    terminal: "Barter Markets",
    research: "Barter Research",
    quant: "Barter Quant Lab",
    portfolio: "Barter Portfolio",
    academy: "Barter Academy",
  },
  disclaimer:
    "Market quotes are delayed/end-of-day data from Yahoo Finance for research and educational use only. Barter is not a SEBI-registered investment adviser or brokerage.",
} as const;

export function getIndianMarketSession(): {
  label: string;
  isOpen: boolean;
  detail: string;
} {
  // Compute IST (UTC+5:30) market hours: Mon-Fri 09:15 - 15:30 IST
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60_000;
  const ist = new Date(utcMs + 5.5 * 3600_000);
  const day = ist.getDay(); // 0 Sun .. 6 Sat
  const mins = ist.getHours() * 60 + ist.getMinutes();
  const isWeekday = day >= 1 && day <= 5;
  const isOpen = isWeekday && mins >= 9 * 60 + 15 && mins <= 15 * 60 + 30;
  return {
    label: isOpen ? "NSE/BSE Open" : "NSE/BSE Closed",
    isOpen,
    detail: isOpen ? "Regular session (09:15–15:30 IST)" : "After-hours / last close",
  };
}
