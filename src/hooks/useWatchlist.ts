import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { isFetchOrNetworkError, isLocalSessionUser, readLocalStore, writeLocalStore } from "@/lib/localStore";
import { toast } from "sonner";

export interface WatchlistItem {
  id: string;
  user_id: string;
  symbol: string;
  exchange: string;
  added_at: string;
}

const localKey = (userId: string) => `barter_watchlist_${userId}`;

export function useWatchlist() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["watchlist", user?.id],
    queryFn: async () => {
      if (!user) return [];
      if (!isSupabaseConfigured || isLocalSessionUser(user)) {
        return readLocalStore<WatchlistItem[]>(localKey(user.id), []);
      }
      try {
        const { data, error } = await supabase
          .from("watchlist")
          .select("*")
          .eq("user_id", user.id)
          .order("added_at", { ascending: false });
        if (error) {
          if (isFetchOrNetworkError(error)) return readLocalStore<WatchlistItem[]>(localKey(user.id), []);
          throw error;
        }
        return data || [];
      } catch (err) {
        if (isFetchOrNetworkError(err)) return readLocalStore<WatchlistItem[]>(localKey(user.id), []);
        throw err;
      }
    },
    enabled: !!user,
  });

  const addLocal = (symbol: string, exchange: string) => {
    if (!user) return;
    const prev = readLocalStore<WatchlistItem[]>(localKey(user.id), []);
    if (prev.some((i) => i.symbol === symbol)) return;
    const next: WatchlistItem[] = [
      { id: `${Date.now()}-${symbol}`, user_id: user.id, symbol, exchange, added_at: new Date().toISOString() },
      ...prev,
    ];
    writeLocalStore(localKey(user.id), next);
  };

  const removeLocal = (symbol: string) => {
    if (!user) return;
    const prev = readLocalStore<WatchlistItem[]>(localKey(user.id), []);
    writeLocalStore(localKey(user.id), prev.filter((i) => i.symbol !== symbol));
  };

  const addMutation = useMutation({
    mutationFn: async ({ symbol, exchange = "NSE" }: { symbol: string; exchange?: string }) => {
      if (!user) throw new Error("Sign in to save your watchlist");
      if (!isSupabaseConfigured || isLocalSessionUser(user)) {
        addLocal(symbol, exchange);
        return;
      }
      try {
        const { error } = await supabase.from("watchlist").insert({ user_id: user.id, symbol, exchange });
        if (error) {
          if (isFetchOrNetworkError(error)) {
            addLocal(symbol, exchange);
            return;
          }
          if (!error.message.includes("duplicate")) throw error;
        }
      } catch (err) {
        if (isFetchOrNetworkError(err)) {
          addLocal(symbol, exchange);
          return;
        }
        throw err;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["watchlist"] });
      toast.success("Added to watchlist");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeMutation = useMutation({
    mutationFn: async (symbol: string) => {
      if (!user) throw new Error("Not signed in");
      if (!isSupabaseConfigured || isLocalSessionUser(user)) {
        removeLocal(symbol);
        return;
      }
      try {
        const { error } = await supabase.from("watchlist").delete().eq("user_id", user.id).eq("symbol", symbol);
        if (error) {
          if (isFetchOrNetworkError(error)) {
            removeLocal(symbol);
            return;
          }
          throw error;
        }
      } catch (err) {
        if (isFetchOrNetworkError(err)) {
          removeLocal(symbol);
          return;
        }
        throw err;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["watchlist"] });
      toast.success("Removed from watchlist");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return {
    items,
    isLoading,
    isInWatchlist: (symbol: string) => items.some((i) => i.symbol === symbol),
    add: addMutation.mutate,
    remove: removeMutation.mutate,
    toggle: (symbol: string, exchange = "NSE") => {
      if (items.some((i) => i.symbol === symbol)) removeMutation.mutate(symbol);
      else addMutation.mutate({ symbol, exchange });
    },
  };
}
