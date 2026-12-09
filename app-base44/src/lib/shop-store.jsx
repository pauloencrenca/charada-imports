import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { salePrice } from "@/lib/store";

const CartContext = createContext(null);
const FavoritesContext = createContext(null);

export function ShopProvider({ children }) {
  const [items, setItems] = useState([]);
  const [favoriteSlugs, setFavoriteSlugs] = useState([]);
  const [isCartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    try {
      const rawCart = localStorage.getItem("charada.cart");
      if (rawCart) setItems(JSON.parse(rawCart));
      const rawFav = localStorage.getItem("charada.favorites");
      if (rawFav) setFavoriteSlugs(JSON.parse(rawFav));
    } catch {
      /* carrinho local indisponível */
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("charada.cart", JSON.stringify(items));
    } catch {
      /* ignora */
    }
  }, [items]);

  useEffect(() => {
    try {
      localStorage.setItem("charada.favorites", JSON.stringify(favoriteSlugs));
    } catch {
      /* ignora */
    }
  }, [favoriteSlugs]);

  const addItem = useCallback((product, size, qty = 1) => {
    const key = `${product.slug}-${size}`;
    setItems((current) => {
      const found = current.find((i) => i.key === key);
      if (found) return updateQty(current, key, qty);
      return [
        ...current,
        {
          key,
          slug: product.slug,
          name: product.name,
          brand_name: product.brand_name,
          image_url: product.image_url,
          image_key: product.image_key,
          size,
          price_cents: salePrice(product),
          qty,
        },
      ];
    });
    setCartOpen(true);
  }, []);

  const cart = useMemo(
    () => ({
      items,
      isCartOpen,
      openCart: () => setCartOpen(true),
      closeCart: () => setCartOpen(false),
      addItem,
      removeItem: (key) => setItems((current) => current.filter((i) => i.key !== key)),
      setQty: (key, qty) =>
        setItems((current) =>
          qty <= 0
            ? current.filter((i) => i.key !== key)
            : current.map((i) => (i.key === key ? { ...i, qty } : i))
        ),
      clear: () => setItems([]),
      count: items.reduce((sum, i) => sum + i.qty, 0),
      subtotal: items.reduce((sum, i) => sum + i.qty * i.price_cents, 0),
    }),
    [items, isCartOpen, addItem]
  );

  const favorites = useMemo(
    () => ({
      slugs: favoriteSlugs,
      has: (slug) => favoriteSlugs.includes(slug),
      toggle: (slug) =>
        setFavoriteSlugs((list) => (list.includes(slug) ? list.filter((s) => s !== slug) : [...list, slug])),
    }),
    [favoriteSlugs]
  );

  return (
    <CartContext.Provider value={cart}>
      <FavoritesContext.Provider value={favorites}>{children}</FavoritesContext.Provider>
    </CartContext.Provider>
  );
}

function updateQty(items, key, qty) {
  if (qty <= 0) return items.filter((i) => i.key !== key);
  return items.map((i) => (i.key === key ? { ...i, qty } : i));
}

export function useCart() {
  return useContext(CartContext);
}

export function useFavorites() {
  return useContext(FavoritesContext);
}

export function useIsMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}