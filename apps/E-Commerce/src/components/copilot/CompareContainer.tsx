"use client";

import { useCompare } from "@/contexts/CompareContext";
import CompareConfigureDrawer from "./CompareConfigureDrawer";
import { useCart } from "@/contexts/CartContext";

export default function CompareContainer() {
  const { isCompareDrawerOpen, setIsCompareDrawerOpen, selectedProducts } = useCompare();
  const { addToCart } = useCart();

  return (
    <CompareConfigureDrawer
      isOpen={isCompareDrawerOpen}
      onClose={() => setIsCompareDrawerOpen(false)}
      productIds={selectedProducts.map(p => p.id)}
      onAddToCart={(productId, quantity, variantId, addOnIds) => {
        const product = selectedProducts.find(p => p.id === productId);
        if (product) {
          // Transform CompareProduct to CartProduct format
          addToCart({
            id: product.id,
            _id: product.id,
            productId: product.id,
            slug: product.slug,
            title: product.title,
            name: product.title,
            images: product.images.map(url => ({ url })),
            sale_price: product.price,
            price: product.originalPrice || product.price,
            regular_price: product.originalPrice || product.price,
            stock: product.stock,
            shop: product.shopName ? { name: product.shopName } : undefined,
          }, quantity);
        }
      }}
    />
  );
}