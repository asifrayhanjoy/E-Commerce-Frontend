"use client";

import axiosInstance from "@/utils/axiosInstance";
import { toast } from "react-hot-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  ChevronRight,
  LineChart,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import React, { useState } from "react";
import { AxiosError } from "axios";

type PricingRecommendation = {
  id: string;
  productId: string;
  shopId: string;
  currentPrice: number;
  recommendedPrice: number;
  minMarginFloor: number;
  reasonCode: "LOW_STOCK_SURGE" | "SLOW_MOVING_CLEARANCE" | "HIGH_CART_DROP";
  projectedRevenueDelta: number;
  status: "PENDING" | "APPLIED" | "DISMISSED";
  createdAt: string;
  product?: {
    id: string;
    title: string;
    slug: string;
    images?: any[];
    stock: number;
    regular_price: number;
  };
};

const reasonConfig: Record<
  PricingRecommendation["reasonCode"],
  { label: string; icon: React.ReactNode; description: string; color: string }
> = {
  LOW_STOCK_SURGE: {
    label: "Low Stock Surge",
    icon: <TrendingUp size={16} />,
    description: "Inventory is running low. Raising price maximizes margin on scarce stock.",
    color: "text-amber-400 bg-amber-400/10 border-amber-400/30",
  },
  SLOW_MOVING_CLEARANCE: {
    label: "Slow Moving Clearance",
    icon: <TrendingDown size={16} />,
    description: "Product hasn't sold in 30+ days. Reduce price to clear inventory above margin floor.",
    color: "text-blue-400 bg-blue-400/10 border-blue-400/30",
  },
  HIGH_CART_DROP: {
    label: "High Cart Drop",
    icon: <AlertTriangle size={16} />,
    description: "High cart abandonment rate. Slight discount encourages conversion.",
    color: "text-purple-400 bg-purple-400/10 border-purple-400/30",
  },
};

const Page = () => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const queryClient = useQueryClient();

  // Fetch pending pricing recommendations
  const { data: recommendations = [], isLoading } = useQuery({
    queryKey: ["margin-guard-recommendations"],
    queryFn: async () => {
      const res = await axiosInstance.get("/api/v1/growth/pricing/recommendations?status=PENDING");
      return res?.data?.recommendations || [];
    },
  });

  // Trigger pricing analysis
  const analyzeMutation = useMutation({
    mutationFn: async () => {
      const res = await axiosInstance.post("/api/v1/growth/pricing/analyze");
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || `Analysis complete`);
      queryClient.invalidateQueries({ queryKey: ["margin-guard-recommendations"] });
    },
    onError: (error: AxiosError<{ message: string }>) => {
      toast.error(error?.response?.data?.message || "Analysis failed. Please try again.");
    },
  });

  // Apply a recommendation
  const applyMutation = useMutation({
    mutationFn: async (recommendationId: string) => {
      const res = await axiosInstance.post(`/api/v1/growth/pricing/apply/${recommendationId}`);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || "Price updated successfully!");
      queryClient.invalidateQueries({ queryKey: ["margin-guard-recommendations"] });
    },
    onError: (error: AxiosError<{ message: string }>) => {
      toast.error(error?.response?.data?.message || "Failed to apply recommendation.");
    },
  });

  // Dismiss a recommendation
  const dismissMutation = useMutation({
    mutationFn: async (recommendationId: string) => {
      const res = await axiosInstance.post(`/api/v1/growth/pricing/dismiss/${recommendationId}`);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || "Recommendation dismissed.");
      queryClient.invalidateQueries({ queryKey: ["margin-guard-recommendations"] });
    },
    onError: (error: AxiosError<{ message: string }>) => {
      toast.error(error?.response?.data?.message || "Failed to dismiss recommendation.");
    },
  });

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    try {
      await analyzeMutation.mutateAsync();
    } catch {
      // handled by mutation error
    } finally {
      setIsAnalyzing(false);
    }
  };

  const totalProjectedRevenue = recommendations.reduce(
    (sum: number, r: PricingRecommendation) => sum + (r.projectedRevenueDelta || 0),
    0
  );

  return (
    <div className="w-full min-h-screen p-12">
      <div className="flex justify-between items-center mb-2">
        <h2 className="text-2xl font-bold text-white">AI Margin Guard & Smart Pricing</h2>
        <button
          className="text-white px-4 py-2 cursor-pointer bg-blue-600 hover:bg-blue-700 transition rounded-lg flex items-center gap-2"
          onClick={handleAnalyze}
          disabled={isAnalyzing || analyzeMutation.isPending}
        >
          <RefreshCw size={18} className={isAnalyzing ? "animate-spin" : ""} />
          {isAnalyzing ? "Analyzing..." : "Run Analysis"}
        </button>
      </div>
      <div className="flex items-center text-white">
        <Link href={"/dashboard"} className="text-[#80Deea] cursor-pointer">Dashboard</Link>
        <ChevronRight size={20} className="opacity-[.8]" />
        <span>Margin Guard & Pricing</span>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-4 mt-8">
        <div className="bg-gray-900 p-6 rounded-lg shadow-lg border border-gray-800">
          <p className="text-gray-400 text-sm font-medium">Pending Optimizations</p>
          <p className="text-3xl font-bold text-white mt-2">{recommendations.length}</p>
        </div>
        <div className="bg-gray-900 p-6 rounded-lg shadow-lg border border-gray-800">
          <p className="text-gray-400 text-sm font-medium">Projected Revenue Delta</p>
          <p className="text-3xl font-bold text-green-400 mt-2">
            ৳{totalProjectedRevenue.toLocaleString()}
          </p>
        </div>
        <div className="bg-gray-900 p-6 rounded-lg shadow-lg border border-gray-800">
          <p className="text-gray-400 text-sm font-medium">Margin Floor Guard</p>
          <div className="flex items-center gap-2 mt-2">
            <ShieldCheck size={24} className="text-green-400" />
            <span className="text-xl font-bold text-white">85%</span>
          </div>
        </div>
      </div>

      {/* Recommendations list */}
      <div className="mt-8 bg-gray-900 p-6 rounded-lg shadow-lg">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-white flex items-center gap-2">
            <Sparkles size={18} className="text-amber-400" />
            Actionable Price Optimization Suggestions
          </h3>
          <span className="text-xs text-gray-500">
            Never drops below 85% of regular price (Margin Floor)
          </span>
        </div>

        {isLoading ? (
          <p className="text-gray-400 text-center py-8">Loading recommendations...</p>
        ) : recommendations?.length === 0 ? (
          <div className="text-center py-12">
            <BadgeCheck size={48} className="mx-auto text-green-500 mb-4 opacity-50" />
            <p className="text-gray-400">No pending recommendations.</p>
            <p className="text-gray-500 text-sm mt-1">
              Run an analysis to find margin-safe pricing opportunities.
            </p>
          </div>
        ) : (
          <div className="grid gap-4">
            {recommendations.map((rec: PricingRecommendation) => {
              const config = reasonConfig[rec.reasonCode];
              return (
                <div
                  key={rec.id}
                  className="border border-gray-800 rounded-lg p-4 bg-gray-950/50 hover:border-gray-700 transition"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${config.color}`}>
                          {config.icon}
                          {config.label}
                        </span>
                        <span className="text-xs text-gray-500">
                          {new Date(rec.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <h4 className="text-white font-semibold text-[15px] mt-1">
                        {rec.product?.title || "Product"}
                      </h4>
                      <p className="text-gray-500 text-xs mt-1">{config.description}</p>
                      <p className="text-gray-600 text-xs mt-2">
                        Stock: {rec.product?.stock ?? "N/A"} • Margin Floor: ৳{rec.minMarginFloor.toLocaleString()}
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="flex items-center gap-3 justify-end">
                        <div>
                          <p className="text-xs text-gray-500">Current</p>
                          <p className="text-gray-300 font-semibold">৳{rec.currentPrice.toLocaleString()}</p>
                        </div>
                        <ChevronRight size={18} className="text-gray-600" />
                        <div>
                          <p className="text-xs text-gray-500">Recommended</p>
                          <p className="text-green-400 font-bold text-lg">
                            ৳{rec.recommendedPrice.toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 justify-end mt-2">
                        <LineChart size={14} className="text-blue-400" />
                        <span className="text-xs text-blue-400">
                          ±৳{Math.abs(rec.projectedRevenueDelta).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2 mt-4 justify-end">
                    <button
                      onClick={() => dismissMutation.mutate(rec.id)}
                      disabled={dismissMutation.isPending}
                      className="px-4 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm font-medium transition disabled:opacity-50 flex items-center gap-1"
                    >
                      <X size={14} />
                      Dismiss
                    </button>
                    <button
                      onClick={() => applyMutation.mutate(rec.id)}
                      disabled={applyMutation.isPending}
                      className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-medium transition disabled:opacity-50 flex items-center gap-1"
                    >
                      <Check size={14} />
                      Apply
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Info banner */}
      <div className="mt-6 bg-blue-950/30 border border-blue-900/50 rounded-lg p-4 flex items-start gap-3">
        <ShieldCheck size={20} className="text-blue-400 mt-0.5 shrink-0" />
        <div>
          <p className="text-blue-300 text-sm font-semibold">How Margin Guard Works</p>
          <p className="text-gray-500 text-xs mt-1">
            The AI analyzes stock levels, sales velocity, and cart signals to suggest price
            adjustments. Every recommendation is bounded by an 85% margin floor so your
            profitability is always protected. Apply with one click to update pricing atomically
            with a full audit trail.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Page;