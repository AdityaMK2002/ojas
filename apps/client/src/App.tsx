import { Suspense, lazy } from "react";
import { Route, Routes } from "react-router-dom";
import { Layout } from "./components/layout/Layout";
import { RequireAuth } from "./context/AuthContext";
import Account from "./pages/Account";
import AuthPage from "./pages/Auth";
import Checkout from "./pages/Checkout";
import { DropDetail, DropsList } from "./pages/Drops";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";
import OrderDetail from "./pages/OrderDetail";
import ProductPage from "./pages/Product";
import Shop from "./pages/Shop";
import { About, Help } from "./pages/Static";

// The admin console is rarely visited, so keep it out of the main bundle.
const Admin = lazy(() => import("./pages/Admin"));

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="shop" element={<Shop />} />
        <Route path="shop/:category" element={<Shop />} />
        <Route path="search" element={<Shop search />} />
        <Route path="product/:slug" element={<ProductPage />} />
        <Route path="drops" element={<DropsList />} />
        <Route path="drops/:slug" element={<DropDetail />} />
        <Route path="login" element={<AuthPage mode="login" />} />
        <Route path="register" element={<AuthPage mode="register" />} />
        <Route path="checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
        <Route path="orders/:id" element={<RequireAuth><OrderDetail /></RequireAuth>} />
        <Route path="account/*" element={<RequireAuth><Account /></RequireAuth>} />
        <Route
          path="admin/*"
          element={
            <RequireAuth admin>
              <Suspense fallback={<div className="min-h-[50vh]" />}>
                <Admin />
              </Suspense>
            </RequireAuth>
          }
        />
        <Route path="about" element={<About />} />
        <Route path="help" element={<Help />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
