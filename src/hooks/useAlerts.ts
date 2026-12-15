import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { isFetchOrNetworkError, isLocalSessionUser, readLocalStore, writeLocalStore } from "@/lib/localStore";
import { toast } from "sonner";

export interface PriceAlertItem {
  id: string;
  user_id: string;
  symbol: string;
  exchange: string;
  target_price: number;
  direction: "above" | "below";
  triggered: boolean;
  created_at: string;
}

const localKey = (userId: string) => `barter_alerts_${userId}`;

export function useAlerts() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: alerts = [] } = useQuery({
    queryKey: ["alerts", user?.id],
    queryFn: async () => {
      if (!user) return [];
      if (!isSupabaseConfigured || isLocalSessionUser(user)) {
        return readLocalStore<PriceAlertItem[]>(localKey(user.id), []);
      }
      try {
        const { data, error } = await supabase
          .from("price_alerts")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });
        if (error) {
          if (isFetchOrNetworkError(error)) return readLocalStore<PriceAlertItem[]>(localKey(user.id), []);
          throw error;
        }
        return (data || []) as PriceAlertItem[];
      } catch (err) {
        if (isFetchOrNetworkError(err)) return readLocalStore<PriceAlertItem[]>(localKey(user.id), []);
        throw err;
      }
    },
    enabled: !!user,
  });

  const create = useMutation({
    mutationFn: async (a: { symbol: string; exchange?: string; target_price: number; direction: "above" | "below" }) => {
      if (!user) throw new Error("Sign in to set alerts");
      const addLocal = () => {
        const prev = readLocalStore<PriceAlertItem[]>(localKey(user.id), []);
        const next: PriceAlertItem[] = [
          {
            id: `${Date.now()}-${a.symbol}`,
            user_id: user.id,
            symbol: a.symbol,
            exchange: a.exchange || "NSE",
            target_price: a.target_price,
            direction: a.direction,
            triggered: false,
            created_at: new Date().toISOString(),
          },
          ...prev,
        ];
        writeLocalStore(localKey(user.id), next);
      };
      if (!isSupabaseConfigured || isLocalSessionUser(user)) {
        addLocal();
        return;
      }
      try {
        const { error } = await supabase
          .from("price_alerts")
          .insert({ user_id: user.id, symbol: a.symbol, exchange: a.exchange || "NSE", target_price: a.target_price, direction: a.direction });
        if (error) {
          if (isFetchOrNetworkError(error)) { addLocal(); return; }
          throw error;
        }
      } catch (err) {
        if (isFetchOrNetworkError(err)) { addLocal(); return; }
        throw err;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["alerts"] });
      toast.success("Price alert set");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      if (!user) return;
      const removeLocal = () => {
        const prev = readLocalStore<PriceAlertItem[]>(localKey(user.id), []);
        writeLocalStore(localKey(user.id), prev.filter((item) => item.id !== id));
      };
      if (!isSupabaseConfigured || isLocalSessionUser(user)) { removeLocal(); return; }
      try {
        const { error } = await supabase.from("price_alerts").delete().eq("id", id);
        if (error) {
          if (isFetchOrNetworkError(error)) { removeLocal(); return; }
          throw error;
        }
      } catch (err) {
        if (isFetchOrNetworkError(err)) { removeLocal(); return; }
        throw err;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["alerts"] }),
  });

  const markTriggered = useMutation({
    mutationFn: async (id: string) => {
      if (!user) return;
      const triggerLocal = () => {
        const prev = readLocalStore<PriceAlertItem[]>(localKey(user.id), []);
        writeLocalStore(localKey(user.id), prev.map((item) => (item.id === id ? { ...item, triggered: true } : item)));
      };
      if (!isSupabaseConfigured || isLocalSessionUser(user)) { triggerLocal(); return; }
      try {
        const { error } = await supabase.from("price_alerts").update({ triggered: true }).eq("id", id);
        if (error) {
          if (isFetchOrNetworkError(error)) { triggerLocal(); return; }
          throw error;
        }
      } catch (err) {
        if (isFetchOrNetworkError(err)) { triggerLocal(); return; }
        throw err;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["alerts"] }),
  });

  return { alerts, create: create.mutate, remove: remove.mutate, markTriggered: markTriggered.mutate };
}
