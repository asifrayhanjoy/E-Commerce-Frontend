"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import useUser from "@/hooks/use.User";
import { syncProductCart } from "@/utils/productTracking";

export type CartProduct = {
  id?: string;
  _id?: string;
  productId?: string;
  shopId?: string;
  slug?: string;
  title?: string;
  name?: string;
  brand?: string;
  images?: { url?: string }[];
  ratings?: number;
  sale_price?: number;
  price?: number;
  regular_price?: number;
  selectedVariantKey?: string;
  pricingPlanName?: string;
  selectedSize?: string;
  variantName?: string;
  durationOrSpec?: string;
  sold?: number;
  totalSold?: number;
  sold_out?: number;
  stock?: number;
  Shop?: { id?: string; _id?: string; name?: string };
  shop?: { id?: string; _id?: string; name?: string };
};

export type CartItem = {
  product: CartProduct;
  quantity: number;
};

type CartContextValue = {
  cartItems: CartItem[];
  cartCount: number;
  cartTotal: number;
  isReady: boolean;
  addToCart: (product: CartProduct, quantity?: number) => void;
  removeFromCart: (product: CartProduct) => void;
  updateCartQuantity: (product: CartProduct, quantity: number) => void;
  clearCart: () => void;
  isInCart: (product: CartProduct) => boolean;
  getCartQuantity: (product: CartProduct) => number;
};

const STORAGE_KEY = "e-shop-cart";
const CartContext = createContext<CartContextValue | undefined>(undefined);

const getProductKey = (product: CartProduct) =>
  product.id || product._id || product.productId || product.slug;

const getCartLineKey = (product: CartProduct) => {
  const productKey = getProductKey(product);
  return productKey
    ? `${productKey}:${product.selectedVariantKey || "default"}`
    : undefined;
};

const getStorageKey = (user: any) => {
  const userKey = user?.id || user?._id || user?.email || "guest";
  return `${STORAGE_KEY}:${userKey}`;
};

const getProductPrice = (product: CartProduct) => {
  const price = Number(product.sale_price ?? product.price ?? 0);
  return Number.isFinite(price) ? price : 0;
};

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const storageKey = useMemo(() => getStorageKey(user), [user]);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [loadedStorageKey, setLoadedStorageKey] = useState<string | null>(null);

  useEffect(() => {
    let nextItems: CartItem[] = [];

    try {
      const savedCart = window.localStorage.getItem(storageKey);
      if (savedCart) {
        const parsedItems: unknown = JSON.parse(savedCart);
        if (Array.isArray(parsedItems)) {
          nextItems = parsedItems;
        } else {
          console.error("Stored cart data is not an array.");
        }
      }
    } catch (error) {
      console.error("Failed to load cart from local storage.", error);
    }

    setCartItems(nextItems);
    setLoadedStorageKey(storageKey);
  }, [storageKey]);

  useEffect(() => {
    if (loadedStorageKey !== storageKey) {
      return;
    }

    try {
      window.localStorage.setItem(storageKey, JSON.stringify(cartItems));
    } catch (error) {
      console.error("Failed to save cart to local storage.", error);
    }
  }, [cartItems, loadedStorageKey, storageKey]);

  const syncCartChange = useCallback(
    (product: CartProduct, action: "add" | "remove" | "set", quantity = 1) => {
      void syncProductCart(product, user, action, quantity).catch((error) => {
        console.log("Failed to sync cart with database", error);
      });
    },
    [user]
  );

  const addToCart = useCallback(
    (product: CartProduct, quantity = 1) => {
      const lineKey = getCartLineKey(product);
      const nextQuantity = Math.max(1, quantity);

      if (!lineKey) {
        return;
      }

      setCartItems((currentItems) => {
        const existingItem = currentItems.find(
          (item) => getCartLineKey(item.product) === lineKey
        );

        if (existingItem) {
          return currentItems.map((item) =>
            getCartLineKey(item.product) === lineKey
              ? { ...item, quantity: item.quantity + nextQuantity }
              : item
          );
        }

        return [...currentItems, { product, quantity: nextQuantity }];
      });
      syncCartChange(product, "add", nextQuantity);
    },
    [syncCartChange]
  );

  const removeFromCart = useCallback(
    (product: CartProduct) => {
      const lineKey = getCartLineKey(product);

      if (!lineKey) {
        return;
      }

      setCartItems((currentItems) =>
        currentItems.filter((item) => getCartLineKey(item.product) !== lineKey)
      );
      syncCartChange(product, "remove");
    },
    [syncCartChange]
  );

  const updateCartQuantity = useCallback(
    (product: CartProduct, quantity: number) => {
      const lineKey = getCartLineKey(product);

      if (!lineKey) {
        return;
      }

      if (quantity <= 0) {
        removeFromCart(product);
        return;
      }

      setCartItems((currentItems) =>
        currentItems.map((item) =>
          getCartLineKey(item.product) === lineKey
            ? { ...item, quantity }
            : item
        )
      );
      syncCartChange(product, "set", quantity);
    },
    [removeFromCart, syncCartChange]
  );

  const clearCart = useCallback(() => {
    cartItems.forEach((item) => {
      syncCartChange(item.product, "remove");
    });
    setCartItems([]);
  }, [cartItems, syncCartChange]);

  const isInCart = useCallback(
    (product: CartProduct) => {
      const lineKey = getCartLineKey(product);
      return cartItems.some((item) => getCartLineKey(item.product) === lineKey);
    },
    [cartItems]
  );

  const getCartQuantity = useCallback(
    (product: CartProduct) => {
      const lineKey = getCartLineKey(product);
      const item = cartItems.find(
        (cartItem) => getCartLineKey(cartItem.product) === lineKey
      );

      return item?.quantity || 0;
    },
    [cartItems]
  );

  const cartCount = useMemo(
    () => cartItems.reduce((total, item) => total + item.quantity, 0),
    [cartItems]
  );

  const cartTotal = useMemo(
    () =>
      cartItems.reduce(
        (total, item) => total + getProductPrice(item.product) * item.quantity,
        0
      ),
    [cartItems]
  );
  const isReady = loadedStorageKey === storageKey;

  const value = useMemo(
    () => ({
      cartItems,
      cartCount,
      cartTotal,
      isReady,
      addToCart,
      removeFromCart,
      updateCartQuantity,
      clearCart,
      isInCart,
      getCartQuantity,
    }),
    [
      addToCart,
      cartCount,
      cartItems,
      cartTotal,
      isReady,
      clearCart,
      getCartQuantity,
      isInCart,
      removeFromCart,
      updateCartQuantity,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used within CartProvider");
  }

  return context;
}
