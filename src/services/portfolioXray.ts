import { ALL_INDIAN, GLOBAL_STOCKS } from "@/data/catalog";
import type { PortfolioHolding } from "@/hooks/usePortfolio";

const CATALOG_MAP = new Map([...ALL_INDIAN, ...GLOBAL_STOCKS].map((s) => [s.symbol.toUpperCase(), s]));

export const SAMPLE_PORTFOLIO_HOLDINGS: Omit<PortfolioHolding, "id" | "user_id">[] = [
  {
    symbol: "HDFCBANK",
    name: "HDFC Bank",
    exchange: "NSE",
    quantity: 45,
    avg_price: 1580,
    current_price: 1640,
    purchased_at: "2024-03-15T00:00:00.000Z",
  },
  {
    symbol: "RELIANCE",
    name: "Reliance Industries",
    exchange: "NSE",
    quantity: 50,
    avg_price: 1210,
    current_price: 1271,
    purchased_at: "2024-05-10T00:00:00.000Z",
  },
  {
    symbol: "TCS",
    name: "Tata Consultancy Services",
    exchange: "NSE",
    quantity: 20,
    avg_price: 3750,
    current_price: 3890,
    purchased_at: "2024-06-20T00:00:00.000Z",
  },
  {
    symbol: "INFY",
    name: "Infosys",
    exchange: "NSE",
    quantity: 40,
    avg_price: 1320,
    current_price: 1164.1,
    purchased_at: "2024-08-05T00:00:00.000Z",
  },
  {
    symbol: "ITC",
    name: "ITC Limited",
    exchange: "NSE",
    quantity: 110,
    avg_price: 430,
    current_price: 465,
    purchased_at: "2024-09-12T00:00:00.000Z",
  },
  {
    symbol: "SUNPHARMA",
    name: "Sun Pharma",
    exchange: "NSE",
    quantity: 25,
    avg_price: 1620,
    current_price: 1740,
    purchased_at: "2024-11-01T00:00:00.000Z",
  },
];

export interface SectorAllocation {
  sector: string;
  value: number;
  weightPct: number;
  holdingsCount: number;
}

export interface HoldingBreakdown {
  symbol: string;
  name: string;
  exchange: string;
  sector: string;
  invested: number;
  current: number;
  pnl: number;
  pnlPct: number;
  weightPct: number;
}

export interface StressScenario {
  label: string;
  shockPct: number;
  projectedValue: number;
  projectedImpact: number;
}

export interface PortfolioXRayResult {
  totalInvested: number;
  totalCurrent: number;
  totalPnl: number;
  totalPnlPct: number;
  holdingsCount: number;
  topHoldingSymbol: string | null;
  topHoldingWeightPct: number;
  top3WeightPct: number;
  hhi: number;
  diversificationLabel: "Insufficient Data" | "Single-Stock" | "Diversified" | "Moderately Concentrated" | "Concentrated";
  sectors: SectorAllocation[];
  breakdown: HoldingBreakdown[];
  stressScenarios: StressScenario[];
  observations: string[];
}

export function analyzePortfolioXRay(holdings: PortfolioHolding[]): PortfolioXRayResult {
  const raw = holdings.map((h) => {
    const invested = Math.max(0, h.quantity * h.avg_price);
    const current = Math.max(0, h.quantity * h.current_price);
    const pnl = current - invested;
    const pnlPct = invested > 0 ? (pnl / invested) * 100 : 0;
    const sector = CATALOG_MAP.get(h.symbol.toUpperCase())?.sector || "Other";
    return {
      symbol: h.symbol,
      name: h.name,
      exchange: h.exchange,
      sector,
      invested,
      current,
      pnl,
      pnlPct,
    };
  });

  const totalInvested = raw.reduce((a, b) => a + b.invested, 0);
  const totalCurrent = raw.reduce((a, b) => a + b.current, 0);
  const totalPnl = totalCurrent - totalInvested;
  const totalPnlPct = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;

  const breakdown: HoldingBreakdown[] = raw
    .map((r) => ({
      ...r,
      weightPct: totalCurrent > 0 ? +((r.current / totalCurrent) * 100).toFixed(2) : 0,
    }))
    .sort((a, b) => b.weightPct - a.weightPct);

  const sectorMap = new Map<string, { value: number; count: number }>();
  for (const item of breakdown) {
    const prev = sectorMap.get(item.sector) || { value: 0, count: 0 };
    sectorMap.set(item.sector, { value: prev.value + item.current, count: prev.count + 1 });
  }

  const sectors: SectorAllocation[] = Array.from(sectorMap.entries())
    .map(([sector, info]) => ({
      sector,
      value: info.value,
      weightPct: totalCurrent > 0 ? +((info.value / totalCurrent) * 100).toFixed(2) : 0,
      holdingsCount: info.count,
    }))
    .sort((a, b) => b.weightPct - a.weightPct);

  const topHolding = breakdown[0];
  const top3WeightPct = +breakdown
    .slice(0, 3)
    .reduce((acc, b) => acc + b.weightPct, 0)
    .toFixed(2);

  // Herfindahl-Hirschman Index (0 - 10,000)
  const hhi =
    breakdown.length === 0 || totalCurrent <= 0
      ? 0
      : Math.round(
          breakdown.reduce((acc, b) => acc + Math.pow(b.weightPct / 100, 2), 0) * 10000
        );
  const diversificationLabel: PortfolioXRayResult["diversificationLabel"] =
    breakdown.length === 0 || totalCurrent <= 0
      ? "Insufficient Data"
      : breakdown.length === 1
        ? "Single-Stock"
        : hhi < 1500
          ? "Diversified"
          : hhi <= 2500
            ? "Moderately Concentrated"
            : "Concentrated";

  const stressScenarios: StressScenario[] = [
    { label: "Mild Pullback (-10%)", shockPct: -10 },
    { label: "Market Correction (-20%)", shockPct: -20 },
    { label: "Severe Bear Market (-35%)", shockPct: -35 },
  ].map((s) => {
    const projectedImpact = +(totalCurrent * (s.shockPct / 100)).toFixed(2);
    return {
      ...s,
      projectedImpact,
      projectedValue: +(totalCurrent + projectedImpact).toFixed(2),
    };
  });

  const observations: string[] = [];
  if (breakdown.length > 0 && breakdown.length < 5) {
    observations.push(
      `Portfolio holds ${breakdown.length} position${breakdown.length === 1 ? "" : "s"}. Fewer than 5 holdings leaves returns exposed to company-specific events.`
    );
  }
  if (topHolding && topHolding.weightPct > 25) {
    observations.push(
      `Single-stock concentration: ${topHolding.symbol} accounts for ${topHolding.weightPct.toFixed(1)}% of total portfolio value (above 25% threshold).`
    );
  }
  if (sectors[0] && sectors[0].weightPct > 35) {
    observations.push(
      `Sector concentration: ${sectors[0].sector} represents ${sectors[0].weightPct.toFixed(1)}% of total value (above 35% threshold).`
    );
  }
  if (hhi > 2500 && breakdown.length >= 2) {
    observations.push(
      `Herfindahl-Hirschman Index (HHI) is ${hhi}, indicating concentrated capital distribution across top holdings.`
    );
  }
  if (observations.length === 0 && breakdown.length >= 5) {
    observations.push(
      `No single holding exceeds 25% and no single sector exceeds 35% of current portfolio value (HHI ${hhi}).`
    );
  }

  return {
    totalInvested,
    totalCurrent,
    totalPnl,
    totalPnlPct,
    holdingsCount: breakdown.length,
    topHoldingSymbol: topHolding?.symbol ?? null,
    topHoldingWeightPct: topHolding?.weightPct ?? 0,
    top3WeightPct,
    hhi,
    diversificationLabel,
    sectors,
    breakdown,
    stressScenarios,
    observations,
  };
}

function sanitizeCsvCell(val: string): string {
  // Neutralize CSV formula injection prefixes (=, +, -, @, tab, CR)
  return val.trim().replace(/^[=+\-@\t\r]+/, "");
}

export interface CsvParseResult {
  validRows: Omit<PortfolioHolding, "id" | "user_id">[];
  errors: string[];
}

export function parseValidatedPortfolioCsv(csvText: string): CsvParseResult {
  if (!csvText || csvText.length > 100_000) {
    return { validRows: [], errors: ["CSV file is empty or exceeds 100 KB limit."] };
  }

  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { validRows: [], errors: ["No rows found in CSV."] };
  }
  if (lines.length > 201) {
    return { validRows: [], errors: ["CSV exceeds maximum limit of 200 holdings per import."] };
  }

  const validRows: Omit<PortfolioHolding, "id" | "user_id">[] = [];
  const errors: string[] = [];

  const firstCols = lines[0].toLowerCase().split(",").map((c) => c.trim());
  const hasHeader = firstCols.includes("symbol") || firstCols.includes("ticker");
  const startIdx = hasHeader ? 1 : 0;

  for (let i = startIdx; i < lines.length; i++) {
    const rawCols = lines[i].split(",").map((c) => c.trim());
    const rowNum = i + 1;
    if (rawCols.length < 3) {
      errors.push(`Row ${rowNum}: expected at least 3 columns (symbol, quantity, avg_price).`);
      continue;
    }

    const symbol = sanitizeCsvCell(rawCols[0]).toUpperCase().replace(/[^A-Z0-9.-]/g, "");
    const qty = Number(rawCols[1]);
    const avgPrice = Number(rawCols[2]);
    const exRaw = sanitizeCsvCell(rawCols[3] || "NSE").toUpperCase();
    const exchange = ["NSE", "BSE", "NASDAQ", "NYSE"].includes(exRaw) ? exRaw : "NSE";

    if (!symbol || symbol.length > 20) {
      errors.push(`Row ${rowNum}: invalid symbol "${rawCols[0]}".`);
      continue;
    }
    if (!Number.isFinite(qty) || qty <= 0 || qty > 10_000_000) {
      errors.push(`Row ${rowNum}: invalid quantity "${rawCols[1]}".`);
      continue;
    }
    if (!Number.isFinite(avgPrice) || avgPrice <= 0 || avgPrice > 10_000_000) {
      errors.push(`Row ${rowNum}: invalid average price "${rawCols[2]}".`);
      continue;
    }

    const catalogMatch = CATALOG_MAP.get(symbol);
    validRows.push({
      symbol,
      name: catalogMatch?.name || symbol,
      exchange,
      quantity: qty,
      avg_price: avgPrice,
      current_price: avgPrice,
      purchased_at: new Date().toISOString(),
    });
  }

  return { validRows, errors };
}

export function buildPortfolioNarrative(xray: PortfolioXRayResult): string[] {
  if (xray.holdingsCount === 0 || xray.totalCurrent <= 0) {
    return [
      "You haven't added any investments yet. Add a holding, import a CSV, or explore the sample portfolio to see how Barter analyzes concentration and risk.",
    ];
  }

  const lines: string[] = [];
  const sectorCount = xray.sectors.length;
  lines.push(
    `Your portfolio contains ${xray.holdingsCount} ${xray.holdingsCount === 1 ? "company" : "companies"} across ${sectorCount} ${sectorCount === 1 ? "sector" : "sectors"}.`
  );

  const topSector = xray.sectors[0];
  if (topSector) {
    const perHundred = Math.round(topSector.weightPct);
    lines.push(
      `Approximately ₹${perHundred} of every ₹100 invested is in ${topSector.sector} (${topSector.weightPct.toFixed(1)}%).`
    );
  }

  if (xray.holdingsCount === 1 && xray.topHoldingSymbol) {
    lines.push(
      `100% of your capital is in ${xray.topHoldingSymbol}, meaning company-specific news directly drives your entire portfolio.`
    );
  } else if (xray.top3WeightPct > 60) {
    lines.push(
      `Your top 3 holdings account for ${xray.top3WeightPct.toFixed(1)}% of total value, so their performance strongly drives your returns.`
    );
  } else {
    lines.push(
      `Your top 3 holdings make up ${xray.top3WeightPct.toFixed(1)}% of total value (HHI ${xray.hhi}, ${xray.diversificationLabel}).`
    );
  }

  return lines;
}

