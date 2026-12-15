import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { isFetchOrNetworkError, isLocalSessionUser, readLocalStore, writeLocalStore } from "@/lib/localStore";
import { toast } from "sonner";

export interface PortfolioHolding {
  id: string;
  user_id: string;
  symbol: string;
  name: string;
  exchange: string;
  quantity: number;
  avg_price: number;
  current_price: number;
  purchased_at: string;
}

const localKey = (userId: string) => `barter_portfolio_${userId}`;

export function usePortfolio() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: holdings = [], isLoading } = useQuery({
    queryKey: ["portfolio", user?.id],
    queryFn: async () => {
      if (!user) return [];
      if (!isSupabaseConfigured || isLocalSessionUser(user)) {
        return readLocalStore<PortfolioHolding[]>(localKey(user.id), []);
      }
      try {
        const { data, error } = await supabase
          .from("portfolio_holdings")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });
        if (error) {
          if (isFetchOrNetworkError(error)) return readLocalStore<PortfolioHolding[]>(localKey(user.id), []);
          throw error;
        }
        return (data || []) as PortfolioHolding[];
      } catch (err) {
        if (isFetchOrNetworkError(err)) return readLocalStore<PortfolioHolding[]>(localKey(user.id), []);
        throw err;
      }
    },
    enabled: !!user,
  });

  const addLocal = (h: Omit<PortfolioHolding, "id" | "user_id">) => {
    if (!user) return;
    const prev = readLocalStore<PortfolioHolding[]>(localKey(user.id), []);
    const next: PortfolioHolding[] = [
      { ...h, id: `${Date.now()}-${h.symbol}`, user_id: user.id },
      ...prev,
    ];
    writeLocalStore(localKey(user.id), next);
  };

  const add = useMutation({
    mutationFn: async (h: Omit<PortfolioHolding, "id" | "user_id">) => {
      if (!user) throw new Error("Sign in required");
      if (!isSupabaseConfigured || isLocalSessionUser(user)) {
        addLocal(h);
        return;
      }
      try {
        const { error } = await supabase.from("portfolio_holdings").insert({
          user_id: user.id,
          symbol: h.symbol,
          name: h.name,
          exchange: h.exchange,
          quantity: h.quantity,
          avg_price: h.avg_price,
          current_price: h.current_price,
          purchased_at: h.purchased_at,
        });
        if (error) {
          if (isFetchOrNetworkError(error)) {
            addLocal(h);
            return;
          }
          throw error;
        }
      } catch (err) {
        if (isFetchOrNetworkError(err)) {
          addLocal(h);
          return;
        }
        throw err;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["portfolio"] });
      toast.success("Added to portfolio");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const update = useMutation({
    mutationFn: async ({ id, ...patch }: Partial<PortfolioHolding> & { id: string }) => {
      if (!user) return;
      if (!isSupabaseConfigured || isLocalSessionUser(user)) {
        const prev = readLocalStore<PortfolioHolding[]>(localKey(user.id), []);
        writeLocalStore(localKey(user.id), prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
        return;
      }
      try {
        const { error } = await supabase.from("portfolio_holdings").update(patch).eq("id", id).eq("user_id", user.id);
        if (error) {
          if (isFetchOrNetworkError(error)) {
            const prev = readLocalStore<PortfolioHolding[]>(localKey(user.id), []);
            writeLocalStore(localKey(user.id), prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
            return;
          }
          throw error;
        }
      } catch (err) {
        if (isFetchOrNetworkError(err)) {
          const prev = readLocalStore<PortfolioHolding[]>(localKey(user.id), []);
          writeLocalStore(localKey(user.id), prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
          return;
        }
        throw err;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["portfolio"] }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      if (!user) return;
      if (!isSupabaseConfigured || isLocalSessionUser(user)) {
        const prev = readLocalStore<PortfolioHolding[]>(localKey(user.id), []);
        writeLocalStore(localKey(user.id), prev.filter((row) => row.id !== id));
        return;
      }
      try {
        const { error } = await supabase.from("portfolio_holdings").delete().eq("id", id).eq("user_id", user.id);
        if (error) {
          if (isFetchOrNetworkError(error)) {
            const prev = readLocalStore<PortfolioHolding[]>(localKey(user.id), []);
            writeLocalStore(localKey(user.id), prev.filter((row) => row.id !== id));
            return;
          }
          throw error;
        }
      } catch (err) {
        if (isFetchOrNetworkError(err)) {
          const prev = readLocalStore<PortfolioHolding[]>(localKey(user.id), []);
          writeLocalStore(localKey(user.id), prev.filter((row) => row.id !== id));
          return;
        }
        throw err;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["portfolio"] });
      toast.success("Holding removed");
    },
  });

  const totals = holdings.reduce(
    (acc, h) => {
      const invested = h.quantity * h.avg_price;
      const current = h.quantity * h.current_price;
      acc.invested += invested;
      acc.current += current;
      acc.pnl += current - invested;
      return acc;
    },
    { invested: 0, current: 0, pnl: 0 }
  );

  return {
    holdings,
    isLoading,
    totals,
    add: add.mutate,
    update: update.mutate,
    remove: remove.mutate,
  };
}
