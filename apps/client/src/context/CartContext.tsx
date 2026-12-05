import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { ApiError, api, errorMessage } from "../lib/api";
import type { Cart } from "../types";
import { useToast } from "./ToastContext";

type CartApi = {
  cart: Cart | undefined;
  count: number;
  loading: boolean;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  /** Resolves true on success. Failures are toasted unless `silent`. */
  add: (variantId: string, qty?: number, opts?: { silent?: boolean; openDrawer?: boolean }) => Promise<{ ok: true } | { ok: false; error: ApiError | Error }>;
  setQty: (variantId: string, qty: number) => Promise<void>;
  remove: (variantId: string) => Promise<void>;
  applyCoupon: (code: string) => Promise<boolean>;
  removeCoupon: () => Promise<void>;
};

const Ctx = createContext<CartApi | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const q = useQuery({ queryKey: ["cart"], queryFn: () => api.get<Cart>("/cart"), staleTime: 30_000 });
  const put = useCallback((c: Cart) => qc.setQueryData(["cart"], c), [qc]);

  const value = useMemo<CartApi>(
    () => ({
      cart: q.data,
      count: q.data?.count ?? 0,
      loading: q.isLoading,
      drawerOpen,
      openDrawer: () => setDrawerOpen(true),
      closeDrawer: () => setDrawerOpen(false),

      async add(variantId, qty = 1, opts = {}) {
        try {
          put(await api.post<Cart>("/cart/items", { variantId, qty }));
          if (opts.openDrawer !== false) setDrawerOpen(true);
          return { ok: true } as const;
        } catch (e) {
          if (!opts.silent) toast.error(errorMessage(e));
          return { ok: false, error: e as Error } as const;
        }
      },
      async setQty(variantId, qty) {
        try {
          put(await api.patch<Cart>(`/cart/items/${variantId}`, { qty }));
        } catch (e) {
          toast.error(errorMessage(e));
          void qc.invalidateQueries({ queryKey: ["cart"] });
        }
      },
      async remove(variantId) {
        try {
          put(await api.del<Cart>(`/cart/items/${variantId}`));
        } catch (e) {
          toast.error(errorMessage(e));
        }
      },
      async applyCoupon(code) {
        try {
          put(await api.post<Cart>("/cart/coupon", { code }));
          toast.success("Code applied");
          return true;
        } catch (e) {
          toast.error(errorMessage(e));
          return false;
        }
      },
      async removeCoupon() {
        put(await api.del<Cart>("/cart/coupon"));
      },
    }),
    [q.data, q.isLoading, drawerOpen, put, qc, toast],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart(): CartApi {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCart must be used inside <CartProvider>");
  return v;
}
