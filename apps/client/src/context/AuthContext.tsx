import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { api } from "../lib/api";
import type { User } from "../types";

type AuthApi = {
  /** undefined while the first check is in flight, null for visitors */
  user: User | null | undefined;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  setUser: (u: User | null) => void;
};

const Ctx = createContext<AuthApi | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const me = useQuery({
    queryKey: ["me"],
    queryFn: () => api.get<{ user: User | null }>("/auth/me").then((r) => r.user),
    staleTime: Infinity,
    retry: false,
  });

  const setUser = useCallback((u: User | null) => qc.setQueryData(["me"], u), [qc]);

  // Signing in changes what the cart, orders and wishlist contain, so refetch them.
  const refreshPersonalData = useCallback(() => {
    void qc.invalidateQueries({ queryKey: ["cart"] });
    void qc.invalidateQueries({ queryKey: ["orders"] });
    void qc.invalidateQueries({ queryKey: ["wishlist"] });
  }, [qc]);

  const value = useMemo<AuthApi>(
    () => ({
      user: me.isLoading ? undefined : (me.data ?? null),
      loading: me.isLoading,
      setUser,
      async login(email, password) {
        const { user } = await api.post<{ user: User }>("/auth/login", { email, password });
        setUser(user);
        refreshPersonalData();
        return user;
      },
      async register(name, email, password) {
        const { user } = await api.post<{ user: User }>("/auth/register", { name, email, password });
        setUser(user);
        refreshPersonalData();
        return user;
      },
      async logout() {
        await api.post("/auth/logout").catch(() => undefined);
        setUser(null);
        qc.removeQueries({ queryKey: ["orders"] });
        qc.removeQueries({ queryKey: ["wishlist"] });
        void qc.invalidateQueries({ queryKey: ["cart"] });
      },
    }),
    [me.isLoading, me.data, setUser, refreshPersonalData, qc],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthApi {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside <AuthProvider>");
  return v;
}

/** Sends visitors to sign in, then back to where they were headed. */
export function RequireAuth({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="min-h-[50vh]" />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (admin && user.role !== "admin") return <Navigate to="/" replace />;
  return <>{children}</>;
}
