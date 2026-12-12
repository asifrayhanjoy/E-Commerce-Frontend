"use client";

import { createContext, useContext, useState, useCallback, useMemo, ReactNode } from "react";

type CompareProduct = {
  id: string;
  title: string;
  slug: string;
  price: number;
  originalPrice?: number;
  currency: string;
  images: string[];
  category: string;
  stock: number;
  rating?: number;
  reviewCount?: number;
  shopName?: string;
  variants?: any[];
  addOns?: any[];
};

type CompareContextType = {
  selectedProducts: CompareProduct[];
  maxProducts: number;
  isCompareDrawerOpen: boolean;
  setIsCompareDrawerOpen: (open: boolean) => void;
  addToCompare: (product: CompareProduct) => boolean;
  removeFromCompare: (productId: string) => void;
  clearCompare: () => void;
  isInCompare: (productId: string) => boolean;
  canAddMore: () => boolean;
};

const CompareContext = createContext<CompareContextType | undefined>(undefined);

export function CompareProvider({ children, maxProducts = 4 }: { children: ReactNode; maxProducts?: number }) {
  const [selectedProducts, setSelectedProducts] = useState<CompareProduct[]>([]);
  const [isCompareDrawerOpen, setIsCompareDrawerOpen] = useState(false);

  const isInCompare = useCallback((productId: string) => {
    return selectedProducts.some(p => p.id === productId);
  }, [selectedProducts]);

  const canAddMore = useCallback(() => {
    return selectedProducts.length < maxProducts;
  }, [selectedProducts.length, maxProducts]);

  const addToCompare = useCallback((product: CompareProduct) => {
    if (isInCompare(product.id)) {
      return false;
    }
    if (!canAddMore()) {
      return false;
    }
    setSelectedProducts(prev => [...prev, product]);
    return true;
  }, [isInCompare, canAddMore]);

  const removeFromCompare = useCallback((productId: string) => {
    setSelectedProducts(prev => prev.filter(p => p.id !== productId));
  }, []);

  const clearCompare = useCallback(() => {
    setSelectedProducts([]);
  }, []);

  const value = useMemo(() => ({
    selectedProducts,
    maxProducts,
    isCompareDrawerOpen,
    setIsCompareDrawerOpen,
    addToCompare,
    removeFromCompare,
    clearCompare,
    isInCompare,
    canAddMore,
  }), [
    selectedProducts,
    maxProducts,
    isCompareDrawerOpen,
    setIsCompareDrawerOpen,
    addToCompare,
    removeFromCompare,
    clearCompare,
    isInCompare,
    canAddMore,
  ]);

  return (
    <CompareContext.Provider value={value}>
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare() {
  const context = useContext(CompareContext);
  if (!context) {
    throw new Error("useCompare must be used within a CompareProvider");
  }
  return context;
}