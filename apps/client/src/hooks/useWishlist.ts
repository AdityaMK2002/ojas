import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, errorMessage } from "../lib/api";

/** Wishlist state lives on the user object, so the heart updates instantly everywhere. */
export function useWishlist() {
  const { user, setUser } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const qc = useQueryClient();
  const toast = useToast();
  const ids = new Set(user?.wishlist ?? []);

  async function toggle(productId: string) {
    if (!user) {
      toast.info("Sign in to save your favourites");
      nav(`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`);
      return;
    }
    const has = ids.has(productId);
    setUser({ ...user, wishlist: has ? user.wishlist.filter((i) => i !== productId) : [...user.wishlist, productId] });
    try {
      if (has) await api.del(`/wishlist/${productId}`);
      else await api.post(`/wishlist/${productId}`);
      void qc.invalidateQueries({ queryKey: ["wishlist"] });
    } catch (e) {
      setUser(user); // roll back
      toast.error(errorMessage(e));
    }
  }

  return { has: (id: string) => ids.has(id), toggle, count: ids.size };
}
