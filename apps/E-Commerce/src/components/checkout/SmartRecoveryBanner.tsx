"use client";

import { useEffect, useState, useCallback } from "react";
import { X, Sparkles, Timer, Tag, ShieldCheck } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import axios from "axios";

type RecoveryEvaluation = {
  shouldShow: boolean;
  discountPercent?: number;
  discountAmount?: number;
  message?: string;
  expiresAt?: string;
  eventId?: string;
  riskLevel?: "LOW" | "MEDIUM" | "HIGH";
  incentive?: {
    type: "PERCENTAGE" | "FIXED_AMOUNT" | "FREE_SHIPPING";
    value: number;
    maxDiscount?: number;
  };
};

const SmartRecoveryBanner = () => {
  const { cartItems, cartCount } = useCart();
  const [evaluation, setEvaluation] = useState<RecoveryEvaluation | null>(null);
  const [_isEvaluating, setIsEvaluating] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [sessionKey] = useState(() => {
    if (typeof window !== "undefined") {
      let key = sessionStorage.getItem("cart_session_key");
      if (!key) {
        key = `cart_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        sessionStorage.setItem("cart_session_key", key);
      }
      return key;
    }
    return "";
  });
  const [dismissed, setDismissed] = useState(false);

  // Calculate cart value
  const calculateCartValue = useCallback(() => {
    return cartItems.reduce((sum, item) => {
      const price = Number(item.product?.sale_price ?? item.product?.price ?? 0);
      return sum + price * item.quantity;
    }, 0);
  }, [cartItems]);

  const cartValue = calculateCartValue();

  // Evaluate cart recovery
  const evaluateRecovery = useCallback(async () => {
    if (!sessionKey || cartCount === 0 || dismissed) return;

    setIsEvaluating(true);
    try {
      const response = await axios.post("/api/v1/growth/cart-recovery/evaluate", {
        sessionKey,
        cartValue,
      });

      const data = response.data;
      if (data.success && data.shouldShow) {
        setEvaluation(data);
        // Show banner after a short delay
        setTimeout(() => setIsVisible(true), 1000);
      } else {
        setEvaluation(null);
        setIsVisible(false);
      }
    } catch (error) {
      console.error("Cart recovery evaluation failed:", error);
      setEvaluation(null);
    } finally {
      setIsEvaluating(false);
    }
  }, [sessionKey, cartCount, cartValue, dismissed]);

  // Mark as recovered when user proceeds to checkout
  const markRecovered = useCallback(async (eventId: string) => {
    try {
      await axios.post("/api/v1/growth/cart-recovery/recovered", {
        sessionKey,
        orderId: `order_${Date.now()}`, // Will be replaced with actual order ID
      });
    } catch (error) {
      console.error("Failed to mark cart recovery:", error);
    }
  }, [sessionKey]);

  // Evaluate on mount and when cart changes
  useEffect(() => {
    if (cartCount > 0 && !dismissed) {
      evaluateRecovery();
    } else {
      setEvaluation(null);
      setIsVisible(false);
    }
  }, [cartCount, cartItems, evaluateRecovery, dismissed]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Optionally clear session key on unmount
      // sessionStorage.removeItem("cart_session_key");
    };
  }, []);

  if (!evaluation || !evaluation.shouldShow || !isVisible || dismissed || cartCount === 0) {
    return null;
  }

  const discountPercent = evaluation.discountPercent || 0;
  const discountAmount = evaluation.discountAmount || 0;
  const expiresAt = evaluation.expiresAt ? new Date(evaluation.expiresAt) : null;
  const timeLeft = expiresAt ? Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000)) : 0;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  // Countdown timer
  useEffect(() => {
    if (!expiresAt || timeLeft <= 0) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000));
      if (remaining <= 0) {
        setIsVisible(false);
        clearInterval(interval);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  const handleDismiss = () => {
    setDismissed(true);
    setIsVisible(false);
  };

  const handleProceedToCheckout = () => {
    if (evaluation.eventId) {
      markRecovered(evaluation.eventId);
    }
    // The parent page will handle navigation
  };

  return (
    <div
      className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-[380px] z-50 animate-slide-up"
      role="alert"
      aria-live="polite"
    >
      <style jsx>{`
        @keyframes slide-up {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-slide-up {
          animation: slide-up 0.4s ease-out forwards;
        }
      `}</style>

      <div className="rounded-2xl border border-amber-300/30 bg-gradient-to-r from-amber-50 to-yellow-50 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-amber-200/50 bg-amber-100/50">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-amber-600">
              <Sparkles size={18} />
            </div>
            <span className="font-bold text-amber-900">Special Offer for You!</span>
          </div>
          <button
            onClick={handleDismiss}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-amber-500 hover:bg-amber-200 transition"
            aria-label="Dismiss offer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-4">
          <p className="text-sm font-medium text-amber-800 mb-3">
            {evaluation.message || `Complete your purchase now and get ${discountPercent}% off!`}
          </p>

          {/* Discount badge */}
          <div className="flex items-center gap-2 mb-3">
            <div className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-amber-800 text-sm font-bold">
              <Tag size={14} />
              <span>{discountPercent}% OFF</span>
            </div>
            {evaluation.incentive?.type === "FREE_SHIPPING" && (
              <div className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-green-800 text-sm font-bold">
                <ShieldCheck size={14} />
                <span>Free Shipping</span>
              </div>
            )}
          </div>

          {/* Savings calculation */}
          <div className="rounded-lg bg-white/80 p-3 mb-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-amber-700">Your cart total</span>
              <span className="font-semibold text-amber-900">৳{cartValue.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-sm mt-1">
              <span className="text-amber-700">Discount</span>
              <span className="font-bold text-green-600">-৳{discountAmount.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-sm mt-1 border-t border-amber-200 pt-2">
              <span className="font-semibold text-amber-900">Estimated total</span>
              <span className="font-bold text-lg text-amber-900">৳{(cartValue - discountAmount).toLocaleString()}</span>
            </div>
          </div>

          {/* Countdown timer */}
          {expiresAt && timeLeft > 0 && (
            <div className="flex items-center justify-center gap-2 mb-4 p-2 rounded-lg bg-amber-100/50">
              <Timer size={16} className="text-amber-600" />
              <span className="font-mono font-bold text-amber-800">
                Expires in {formatTime(timeLeft)}
              </span>
            </div>
          )}

          {/* Margin floor protection indicator */}
          <div className="flex items-center gap-2 text-xs text-amber-700/80 mb-4">
            <ShieldCheck size={12} />
            <span>Protected by 85% margin floor — your price never drops below cost</span>
          </div>

          {/* CTA Button */}
          <button
            onClick={handleProceedToCheckout}
            className="w-full h-11 rounded-xl bg-amber-600 text-white font-bold text-sm transition hover:bg-amber-500 active:scale-[0.98] flex items-center justify-center gap-2"
          >
            <Sparkles size={16} />
            Proceed to Checkout & Save
          </button>
        </div>
      </div>
    </div>
  );
};

export default SmartRecoveryBanner;