import { useMemo } from "react";
import { useStocks } from "@/hooks/useStock";
import type { PortfolioHolding } from "@/hooks/usePortfolio";
import { analyzePortfolioXRay, SAMPLE_PORTFOLIO_HOLDINGS } from "@/services/portfolioXray";

export function useSamplePortfolio() {
  const baseHoldings: PortfolioHolding[] = useMemo(
    () =>
      SAMPLE_PORTFOLIO_HOLDINGS.map((h, idx) => ({
        ...h,
        id: `sample-${idx}`,
        user_id: "sample-guest",
      })),
    []
  );

  const items = useMemo(
    () => baseHoldings.map((h) => ({ symbol: h.symbol, exchange: h.exchange })),
    [baseHoldings]
  );

  const { data: live, isLoading } = useStocks(items);

  const holdings = useMemo(() => {
    if (!live?.quotes) return baseHoldings;
    return baseHoldings.map((h) => {
      const q = live.quotes.find((x) => x.symbol === h.symbol);
      return q && Number.isFinite(q.price) ? { ...h, current_price: q.price } : h;
    });
  }, [baseHoldings, live]);

  const xray = useMemo(() => analyzePortfolioXRay(holdings), [holdings]);

  return { holdings, xray, isLoading, isLivePriced: Boolean(live?.quotes?.length) };
}
