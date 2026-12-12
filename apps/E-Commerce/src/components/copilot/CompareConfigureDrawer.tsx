"use client";

import { useState, useCallback, useEffect } from "react";
import {
  X,
  ChevronRight,
  CheckCircle,
  XCircle,
  Star,
  Tag,
  Shield,
  Box,
  Wrench,
  Sparkles,
  Trophy,
  ArrowRight,
  ShoppingBag,
  Maximize2,
  Minimize2,
  Grid,
  List,
  Filter,
  Download,
  Share2,
} from "lucide-react";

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
  variants?: ProductVariant[];
  addOns?: ProductAddOn[];
};

type ProductVariant = {
  id: string;
  sku: string;
  attributes: Record<string, string>;
  price: number;
  stock: number;
};

type ProductAddOn = {
  id: string;
  title: string;
  price: number;
  type: "warranty" | "accessory" | "service" | "protection";
};

type SpecComparison = {
  attribute: string;
  values: Record<string, string>;
  isDifference: boolean;
  winnerProductId?: string;
  importance: "critical" | "high" | "medium" | "low";
};

type ProsCons = {
  pros: string[];
  cons: string[];
};

type BestFitWinner = {
  productId: string;
  useCase: string;
  reason: string;
  confidence: number;
};

type ComparisonMatrix = {
  products: CompareProduct[];
  specs: SpecComparison[];
  prosCons: Record<string, ProsCons>;
  valueForMoneyScores: Record<string, number>;
  bestFitWinner: BestFitWinner | null;
};

type VariantConfig = {
  productId: string;
  selectedVariant?: ProductVariant;
  selectedAddOns: ProductAddOn[];
  livePrice: number;
  originalPrice: number;
  marginSafe: boolean;
  savings: number;
};

type Recommendation = {
  type: "variant" | "addon" | "bundle";
  productId: string;
  title: string;
  reason: string;
  priceImpact: number;
  marginSafe: boolean;
};

type CompareResult = {
  comparison: ComparisonMatrix;
  configurators: VariantConfig[];
  recommendations: Recommendation[];
};

type CompareConfigureDrawerProps = {
  isOpen: boolean;
  onClose: () => void;
  productIds: string[];
  onAddToCart?: (productId: string, quantity: number, variantId?: string, addOnIds?: string[]) => void;
  initialUseCase?: "gaming" | "office" | "budget" | "travel" | "creative" | "general";
};

const USE_CASE_LABELS: Record<string, string> = {
  gaming: "Gaming",
  office: "Office/Work",
  budget: "Budget",
  travel: "Travel",
  creative: "Creative",
  general: "General",
};

const ADD_ON_TYPE_ICONS: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  warranty: Shield,
  accessory: Box,
  service: Wrench,
  protection: Tag,
};

const ADD_ON_TYPE_LABELS: Record<string, string> = {
  warranty: "Warranty",
  accessory: "Accessory",
  service: "Service",
  protection: "Protection",
};

const IMPORTANCE_COLORS: Record<string, string> = {
  critical: "bg-rose-100 text-rose-700 border-rose-200",
  high: "bg-amber-100 text-amber-700 border-amber-200",
  medium: "bg-sky-100 text-sky-700 border-sky-200",
  low: "bg-slate-100 text-slate-700 border-slate-200",
};

const PRODUCT_IMAGE_FALLBACK = "/product-placeholder.svg";

export default function CompareConfigureDrawer({
  isOpen,
  onClose,
  productIds,
  onAddToCart,
  initialUseCase = "general",
}: CompareConfigureDrawerProps) {
  const [result, setResult] = useState<CompareResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [useCase, setUseCase] = useState<"gaming" | "office" | "budget" | "travel" | "creative" | "general">(initialUseCase);
  const [includeVariants, setIncludeVariants] = useState(true);
  const [includeAddOns, setIncludeAddOns] = useState(true);
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [expandedSpecs, setExpandedSpecs] = useState<Set<string>>(new Set());
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [selectedAddOns, setSelectedAddOns] = useState<Record<string, string[]>>({});
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Fetch comparison data
  const fetchComparison = useCallback(async () => {
    if (productIds.length < 2) return;

    setIsLoading(true);
    setError("");

    try {
      const response = await fetch("/api/v1/recommendations/compare-and-configure", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          productIds,
          useCase,
          includeVariants,
          includeAddOns,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Comparison failed");
      }

      setResult(data.data);

      // Initialize selected variants and add-ons from configurators
      const initialVariants: Record<string, string> = {};
      const initialAddOns: Record<string, string[]> = {};

      data.data.configurators.forEach((config: VariantConfig) => {
        if (config.selectedVariant) {
          initialVariants[config.productId] = config.selectedVariant.id;
        }
        initialAddOns[config.productId] = config.selectedAddOns.map((a: ProductAddOn) => a.id);
      });

      setSelectedVariants(initialVariants);
      setSelectedAddOns(initialAddOns);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load comparison");
    } finally {
      setIsLoading(false);
    }
  }, [productIds, useCase, includeVariants, includeAddOns]);

  useEffect(() => {
    fetchComparison();
  }, [fetchComparison]);

  // Handle variant selection
  const handleVariantChange = (productId: string, variantId: string) => {
    setSelectedVariants(prev => ({ ...prev, [productId]: variantId }));
  };

  // Handle add-on selection
  const handleAddOnToggle = (productId: string, addOnId: string) => {
    setSelectedAddOns(prev => {
      const current = prev[productId] || [];
      const updated = current.includes(addOnId)
        ? current.filter(id => id !== addOnId)
        : [...current, addOnId];
      return { ...prev, [productId]: updated };
    });
  };

  // Calculate live price for a product based on selections
  const calculateLivePrice = (productId: string, configurator: VariantConfig) => {
    const basePrice = configurator.originalPrice - configurator.savings;
    const variant = configurator.selectedVariant;
    const variantPrice = variant ? variant.price - basePrice : 0;
    const addOnIds = selectedAddOns[productId] || [];
    const addOnsPrice = addOnIds.reduce((sum, id) => {
      const addOn = configurator.selectedAddOns.find(a => a.id === id);
      return sum + (addOn?.price || 0);
    }, 0);
    return basePrice + variantPrice + addOnsPrice;
  };

  // Handle add configured product to cart
  const handleAddConfiguredToCart = (productId: string) => {
    const configurator = result?.configurators.find(c => c.productId === productId);
    if (!configurator || !onAddToCart) return;

    const variantId = selectedVariants[productId];
    const addOnIds = selectedAddOns[productId] || [];

    onAddToCart(productId, 1, variantId, addOnIds);
  };

  // Format price
  const formatPrice = (price: number, currency = "USD") => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
    }).format(price);
  };

  // Get importance badge
  const getImportanceBadge = (importance: string) => (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium border ${IMPORTANCE_COLORS[importance] || IMPORTANCE_COLORS.low}`}>
      {importance.charAt(0).toUpperCase() + importance.slice(1)}
    </span>
  );

  // Check if variant is selected
  const isVariantSelected = (productId: string, variantId: string) => {
    return selectedVariants[productId] === variantId;
  };

  // Check if add-on is selected
  const isAddOnSelected = (productId: string, addOnId: string) => {
    return (selectedAddOns[productId] || []).includes(addOnId);
  };

  // Toggle spec expansion
  const toggleSpec = (attribute: string) => {
    setExpandedSpecs(prev => {
      const next = new Set(prev);
      if (next.has(attribute)) {
        next.delete(attribute);
      } else {
        next.add(attribute);
      }
      return next;
    });
  };

  if (!isOpen) return null;

  // Sticky comparison bar (shown when drawer is collapsed)
  if (isCollapsed && result) {
    return (
      <div className="fixed bottom-0 left-0 right-0 z-[70] bg-white border-t border-slate-200 shadow-[0_-10px_30px_rgba(0,0,0,0.1)]">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setIsCollapsed(false)}
                className="flex items-center gap-2 rounded-lg bg-sky-500 px-3 py-2 text-white font-medium shadow-[0_4px_16px_rgba(34,211,238,0.4)] hover:bg-sky-400 transition-all"
              >
                <Maximize2 size={18} />
                <span className="hidden sm:inline">Expand</span>
              </button>
              <span className="text-sm font-semibold text-slate-900">Comparing {result.comparison.products.length} products</span>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-bold">
                <Trophy size={12} />
                Best: {result.comparison.bestFitWinner && result.comparison.products.find(p => p.id === result.comparison.bestFitWinner?.productId)?.title || "—"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {result.configurators.map(config => {
                const product = result.comparison.products.find(p => p.id === config.productId);
                if (!product) return null;
                const livePrice = calculateLivePrice(product.id, config);
                return (
                  <div key={product.id} className="hidden sm:flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5">
                    <img src={product.images[0] || PRODUCT_IMAGE_FALLBACK} alt="" className="size-8 rounded bg-slate-100" />
                    <span className="text-sm font-semibold text-slate-900">{formatPrice(livePrice)}</span>
                    {config.marginSafe ? (
                      <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-600">
                        <CheckCircle size={10} /> Margin Safe
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] font-medium text-rose-600">
                        <XCircle size={10} /> Below Margin
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <aside className="fixed bottom-0 right-0 top-0 z-[70] w-full max-w-7xl flex flex-col bg-white shadow-[0_-10px_30px_rgba(0,0,0,0.1)]" role="dialog" aria-modal="true" aria-labelledby="compare-title">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3 bg-gradient-to-r from-slate-50 to-white sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            aria-label="Close comparison"
          >
            <X size={20} />
          </button>
          <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-[0_4px_16px_rgba(245,158,11,0.4)]">
            <Grid size={20} />
          </div>
          <div>
            <h2 id="compare-title" className="text-lg font-bold text-slate-900">Compare & Configure</h2>
            <p className="text-sm text-slate-500">{result?.comparison.products.length || productIds.length} products selected</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsCollapsed(true)}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            aria-label="Collapse to bar"
          >
            <Minimize2 size={20} />
          </button>
          <button
            type="button"
            onClick={() => {}}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            aria-label="Share comparison"
          >
            <Share2 size={20} />
          </button>
          <button
            type="button"
            onClick={() => {}}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            aria-label="Export comparison"
          >
            <Download size={20} />
          </button>
        </div>
      </header>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-3 bg-white/50 sticky top-16 z-10 backdrop-blur-sm">
        {/* Use Case Selector */}
        <div className="flex items-center gap-2">
          <label htmlFor="use-case" className="text-sm font-medium text-slate-700 hidden sm:block">Use Case:</label>
          <select
            id="use-case"
            value={useCase}
            onChange={(e) => setUseCase(e.target.value as typeof useCase)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 outline-none"
          >
            {Object.entries(USE_CASE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {/* Toggles */}
        <div className="flex items-center gap-4 ml-auto">
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={includeVariants}
              onChange={(e) => setIncludeVariants(e.target.checked)}
              className="rounded border-slate-300 text-sky-500 focus:ring-sky-400"
            />
            <Tag size={14} className="text-sky-500" /> Variants
          </label>
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={includeAddOns}
              onChange={(e) => setIncludeAddOns(e.target.checked)}
              className="rounded border-slate-300 text-sky-500 focus:ring-sky-400"
            />
            <Box size={14} className="text-sky-500" /> Add-ons
          </label>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {isLoading && (
          <div className="space-y-4 animate-pulse">
            <div className="h-8 rounded-lg bg-slate-100" />
            <div className="h-64 rounded-lg bg-slate-100" />
            <div className="h-48 rounded-lg bg-slate-100" />
          </div>
        )}

        {error && !isLoading && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 mb-4">
            {error}
            <button
              type="button"
              onClick={fetchComparison}
              className="ml-3 text-sky-600 hover:underline font-medium"
            >
              Retry
            </button>
          </div>
        )}

        {result && !isLoading && (
          <>
            {/* Best Fit Winner Banner */}
            {result.comparison.bestFitWinner && (
              <div className="mb-6 rounded-xl bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-200 p-4">
                <div className="flex items-start gap-3">
                  <div className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-amber-500 to-orange-500 text-white shrink-0">
                    <Trophy size={20} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-900">Best Fit for {USE_CASE_LABELS[useCase]}</h3>
                      <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
                        {Math.round(result.comparison.bestFitWinner.confidence * 100)}% Confidence
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-700">{result.comparison.bestFitWinner.reason}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {result.comparison.products.find(p => p.id === result.comparison.bestFitWinner?.productId)?.title}
                      </span>
                      <ArrowRight size={16} className="text-amber-500" />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* View Mode Toggle */}
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">Specification Comparison</h3>
              <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
                    viewMode === "table" ? "bg-white text-sky-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <Grid size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("cards")}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
                    viewMode === "cards" ? "bg-white text-sky-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <List size={16} />
                </button>
              </div>
            </div>

            {/* Comparison Table */}
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              {viewMode === "table" ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200">
                        <th className="sticky left-0 z-10 w-48 px-4 py-3 text-left text-sm font-semibold text-slate-700 border-r border-slate-200">
                          Specification
                        </th>
                        {result.comparison.products.map(product => (
                          <th key={product.id} className="px-4 py-3 text-left text-sm font-semibold text-slate-900 border-r border-slate-200">
                            <div className="flex items-center gap-2">
                              <img src={product.images[0] || PRODUCT_IMAGE_FALLBACK} alt="" className="size-8 rounded bg-slate-100" />
                              <span className="truncate max-w-[140px]">{product.title}</span>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {result.comparison.specs.map((spec, idx) => (
                        <tr key={spec.attribute} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}>
                          <td className="sticky left-0 z-10 w-48 px-4 py-3 text-sm font-medium text-slate-900 border-r border-slate-200">
                            <div className="flex items-center gap-2">
                              <span>{spec.attribute.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</span>
                              {spec.isDifference && (
                                <Filter size={12} className="text-sky-500" />
                              )}
                              {getImportanceBadge(spec.importance)}
                            </div>
                          </td>
                          {result.comparison.products.map(product => {
                            const value = spec.values[product.id] || "N/A";
                            const isWinner = spec.winnerProductId === product.id;
                            const isDifferent = spec.isDifference;

                            return (
                              <td key={product.id} className={`px-4 py-3 text-sm ${isDifferent ? "font-medium" : ""} ${isWinner ? "text-sky-700" : "text-slate-700"} border-r border-slate-200`}>
                                <div className="flex items-center gap-1.5">
                                  {isWinner && <CheckCircle size={14} className="text-emerald-500" />}
                                  <span className={isWinner ? "font-semibold" : ""}>{value}</span>
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-4 space-y-4"> {/* Cards View */}
                  {result.comparison.specs.map(spec => (
                    <div key={spec.attribute} className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleSpec(spec.attribute)}
                        className="w-full flex items-center justify-between p-4 hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-900">{spec.attribute.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</span>
                          {spec.isDifference && <Filter size={14} className="text-sky-500" />}
                          {getImportanceBadge(spec.importance)}
                        </div>
                        <ChevronRight size={18} className={`text-slate-400 transition-transform ${expandedSpecs.has(spec.attribute) ? "rotate-90" : ""}`} />
                      </button>
                      {expandedSpecs.has(spec.attribute) && (
                        <div className="border-t border-slate-200 p-4 bg-slate-50">
                          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            {result.comparison.products.map(product => {
                              const value = spec.values[product.id] || "N/A";
                              const isWinner = spec.winnerProductId === product.id;

                              return (
                                <div key={product.id} className={`rounded-lg p-3 ${isWinner ? "bg-sky-50 border border-sky-200" : "bg-white border border-slate-200"}`}>
                                  <div className="flex items-center gap-2 mb-2">
                                    <img src={product.images[0] || PRODUCT_IMAGE_FALLBACK} alt="" className="size-8 rounded bg-slate-100" />
                                    <span className="text-sm font-medium text-slate-900 truncate">{product.title}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    {isWinner && <CheckCircle size={16} className="text-emerald-500" />}
                                    <span className={`${isWinner ? "font-semibold text-sky-700" : "text-slate-700"}`}>{value}</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Value for Money Scores */}
            <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="mb-4 text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Star size={20} className="text-amber-500" />
                Value for Money Scores
              </h3>
              <div className="flex flex-wrap gap-4">
                {result.comparison.products.map(product => {
                  const score = result.comparison.valueForMoneyScores[product.id] || 0;
                  const isBest = result.comparison.bestFitWinner?.productId === product.id;

                  return (
                    <div key={product.id} className={`flex-1 min-w-[180px] rounded-lg p-4 ${isBest ? "bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-amber-200" : "bg-slate-50 border border-slate-200"}`}>
                      <div className="flex items-center justify-between mb-3">
                        <img src={product.images[0] || PRODUCT_IMAGE_FALLBACK} alt="" className="size-10 rounded bg-slate-100" />
                        {isBest && <Trophy size={20} className="text-amber-500" />}
                      </div>
                      <p className="text-sm font-semibold text-slate-900 truncate">{product.title}</p>
                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex-1 h-2 mr-3 rounded-full bg-slate-200 overflow-hidden">
                          <div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-blue-600 transition-all duration-500" style={{ width: `${score}%` }} />
                        </div>
                        <span className="text-lg font-bold text-slate-900">{score}/100</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Pros & Cons */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {result.comparison.products.map(product => {
                const prosCons = result.comparison.prosCons[product.id];
                if (!prosCons) return null;

                return (
                  <div key={product.id} className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <img src={product.images[0] || PRODUCT_IMAGE_FALLBACK} alt="" className="size-10 rounded bg-slate-100" />
                      <h4 className="font-semibold text-slate-900 truncate">{product.title}</h4>
                    </div>
                    <div className="space-y-3">
                      {prosCons.pros.length > 0 && (
                        <div>
                          <h5 className="mb-2 text-sm font-medium text-emerald-700 flex items-center gap-1">
                            <CheckCircle size={14} /> Pros
                          </h5>
                          <ul className="space-y-1">
                            {prosCons.pros.map((pro, idx) => (
                              <li key={idx} className="text-sm text-slate-700 flex items-start gap-2">
                                <CheckCircle size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                                <span>{pro}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {prosCons.cons.length > 0 && (
                        <div>
                          <h5 className="mb-2 text-sm font-medium text-rose-700 flex items-center gap-1">
                            <XCircle size={14} /> Cons
                          </h5>
                          <ul className="space-y-1">
                            {prosCons.cons.map((con, idx) => (
                              <li key={idx} className="text-sm text-slate-700 flex items-start gap-2">
                                <XCircle size={14} className="text-rose-500 shrink-0 mt-0.5" />
                                <span>{con}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Dynamic Configurators */}
            <div className="mt-6">
              <h3 className="mb-4 text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Box size={20} className="text-sky-500" />
                Dynamic Configurators
                <span className="ml-2 text-sm font-normal text-slate-500">Live pricing with margin protection</span>
              </h3>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {result.configurators.map(config => {
                  const product = result.comparison.products.find(p => p.id === config.productId);
                  if (!product) return null;

                  const livePrice = calculateLivePrice(product.id, config);
                  const marginSafe = livePrice >= config.originalPrice * 0.85;

                  return (
                    <div key={product.id} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                      {/* Product Header */}
                      <div className="p-4 border-b border-slate-200 bg-slate-50">
                        <div className="flex items-start gap-3">
                          <img src={product.images[0] || PRODUCT_IMAGE_FALLBACK} alt="" className="size-14 rounded bg-slate-100" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-sky-600">{product.shopName || "Unknown Shop"}</p>
                            <h4 className="font-semibold text-slate-900 truncate">{product.title}</h4>
                          </div>
                        </div>
                      </div>

                      {/* Variant Selector */}
                      {includeVariants && product.variants && product.variants.length > 0 && (
                        <div className="p-4 border-b border-slate-200">
                          <label className="block text-sm font-medium text-slate-700 mb-2">Select Variant</label>
                          <div className="space-y-2 max-h-40 overflow-y-auto">
                            {product.variants.map(v => {
                              const selected = isVariantSelected(product.id, v.id);
                              return (
                                <button
                                  key={v.id}
                                  type="button"
                                  onClick={() => handleVariantChange(product.id, v.id)}
                                  className={`w-full flex items-center justify-between rounded-lg p-3 text-left transition-all ${selected ? "bg-sky-50 border-2 border-sky-500" : "bg-white border border-slate-200 hover:border-sky-300"}`}
                                >
                                  <div className="flex-1 min-w-0">
                                    <p className="font-medium text-slate-900 truncate">{v.sku}</p>
                                    <p className="text-sm text-slate-500">
                                      {Object.entries(v.attributes).map(([k, val]) => `${k}: ${val}`).join(", ")}
                                    </p>
                                    <p className="text-sm font-semibold text-slate-900">{formatPrice(v.price)}</p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {v.stock > 0 ? (
                                      <span className="text-[10px] font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">{v.stock} in stock</span>
                                    ) : (
                                      <span className="text-[10px] font-medium text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">Out of stock</span>
                                    )}
                                    {selected && <CheckCircle size={18} className="text-sky-500" />}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Add-ons Selector */}
                      {includeAddOns && config.selectedAddOns.length > 0 && (
                        <div className="p-4 border-b border-slate-200">
                          <label className="block text-sm font-medium text-slate-700 mb-2">Add-ons</label>
                          <div className="space-y-2">
                            {config.selectedAddOns.map(addon => {
                              const selected = isAddOnSelected(product.id, addon.id);
                              const Icon = ADD_ON_TYPE_ICONS[addon.type] || Box;

                              return (
                                <label key={addon.id} className="flex items-center gap-3 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={selected}
                                    onChange={() => handleAddOnToggle(product.id, addon.id)}
                                    className="rounded border-slate-300 text-sky-500 focus:ring-sky-400"
                                  />
                                  <Icon size={18} className="text-sky-500" />
                                  <div className="flex-1 min-w-0">
                                    <p className="font-medium text-slate-900 truncate">{addon.title}</p>
                                    <p className="text-sm text-slate-500 capitalize">{ADD_ON_TYPE_LABELS[addon.type]}</p>
                                  </div>
                                  <span className="font-semibold text-slate-900">+{formatPrice(addon.price)}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Live Price Summary */}
                      <div className="p-4 bg-gradient-to-r from-slate-50 to-white">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-slate-700">Live Price</span>
                          {marginSafe ? (
                            <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                              <Shield size={10} /> Margin Safe
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-[10px] font-medium text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">
                              <XCircle size={10} /> Below Margin
                            </span>
                          )}
                        </div>
                        <div className="flex items-baseline justify-between mb-2">
                          <span className="text-2xl font-bold text-slate-900">{formatPrice(livePrice)}</span>
                          {config.savings > 0 && (
                            <span className="text-sm text-emerald-600">Save {formatPrice(config.savings)}</span>
                          )}
                        </div>
                        {config.originalPrice > livePrice && (
                          <div className="flex items-center gap-2 text-sm text-slate-500">
                            <span className="line-through">{formatPrice(config.originalPrice)}</span>
                            <span className="text-emerald-600 font-medium">{Math.round((1 - livePrice / config.originalPrice) * 100)}% off</span>
                          </div>
                        )}

                        {/* Add to Cart Button */}
                        <button
                          type="button"
                          onClick={() => handleAddConfiguredToCart(product.id)}
                          disabled={!onAddToCart}
                          className="mt-3 w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_4px_16px_rgba(34,211,238,0.4)] transition-all duration-200 hover:from-sky-400 hover:to-blue-500 hover:shadow-[0_6px_20px_rgba(34,211,238,0.55)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:from-sky-500 disabled:hover:to-blue-600"
                        >
                          <ShoppingBag size={18} />
                          Add Configured Build to Cart
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recommendations */}
            {result.recommendations.length > 0 && (
              <div className="mt-6">
                <h3 className="mb-4 text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <Sparkles size={20} className="text-sky-500" />
                  Smart Recommendations
                </h3>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {result.recommendations.map((rec, idx) => (
                    <div key={idx} className="rounded-xl border border-slate-200 bg-white p-4 hover:border-sky-300 transition-colors">
                      <div className="flex items-start gap-3">
                        <div className={`grid size-10 place-items-center rounded-full ${rec.type === "variant" ? "bg-sky-100 text-sky-600" : rec.type === "addon" ? "bg-amber-100 text-amber-600" : "bg-emerald-100 text-emerald-600"}`}>
                          {rec.type === "variant" && <Box size={20} />}
                          {rec.type === "addon" && <Shield size={20} />}
                          {rec.type === "bundle" && <Box size={20} />}
                        </div>
                        <div className="flex-1">
                          <h4 className="font-semibold text-slate-900">{rec.title}</h4>
                          <p className="mt-1 text-sm text-slate-600">{rec.reason}</p>
                          <div className="mt-2 flex items-center gap-2">
                            <span className={`text-sm font-semibold ${rec.priceImpact >= 0 ? "text-rose-600" : "text-emerald-600"}`}>
                              {rec.priceImpact >= 0 ? "+" : ""}{formatPrice(rec.priceImpact)}
                            </span>
                            {rec.marginSafe ? (
                              <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                                <Shield size={10} /> Margin Safe
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 text-[10px] font-medium text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">
                                <XCircle size={10} /> Below Margin
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const product = result.comparison.products.find(p => p.id === rec.productId);
                          if (product && onAddToCart) {
                            onAddToCart(rec.productId, 1);
                          }
                        }}
                        disabled={!onAddToCart}
                        className="mt-3 w-full rounded-lg border border-sky-300 bg-white px-4 py-2 text-sm font-medium text-sky-600 hover:bg-sky-50 transition-colors disabled:opacity-50"
                      >
                        Add to Cart
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}