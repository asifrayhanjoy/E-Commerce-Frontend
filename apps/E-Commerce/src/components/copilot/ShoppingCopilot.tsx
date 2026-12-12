"use client";

import { useState, type FormEvent } from "react";
import { Bot, ChevronDown, ChevronUp, Send, Sparkles, Star, X } from "lucide-react";
import Link from "next/link";

type CopilotProduct = {
  id: string;
  title: string;
  slug: string;
  price: number;
  regularPrice: number;
  stock: number;
  inStock: boolean;
  rating: number;
  reviewCount: number;
  imageUrl: string | null;
  shopName: string;
};

type ToolCallInfo = {
  tool: string;
  input: any;
  output?: any;
};

type CopilotResult = {
  answer: string;
  products: CopilotProduct[];
  agentic?: boolean;
  toolCalls?: ToolCallInfo[];
};

const normalizeCopilotProduct = (product: unknown): CopilotProduct | null => {
  if (!product || typeof product !== "object" || Array.isArray(product)) return null;
  const p = product as Record<string, unknown>;
  return {
    id: typeof p.id === "string" ? p.id : "",
    title: typeof p.title === "string" ? p.title : "Untitled Product",
    slug: typeof p.slug === "string" ? p.slug : typeof p.id === "string" ? p.id : "",
    price: typeof p.price === "number" ? p.price : 0,
    regularPrice: typeof p.regularPrice === "number" ? p.regularPrice : 0,
    stock: typeof p.stock === "number" ? p.stock : 0,
    inStock: typeof p.inStock === "boolean" ? p.inStock : (typeof p.stock === "number" ? p.stock > 0 : false),
    rating: typeof p.rating === "number" ? p.rating : 0,
    reviewCount: typeof p.reviewCount === "number" ? p.reviewCount : 0,
    imageUrl: typeof p.imageUrl === "string" ? p.imageUrl : null,
    shopName: typeof p.shopName === "string" ? p.shopName : "Unknown Shop",
  };
};

const suggestions = [
  "Leather wallets under ৳1000",
  "Compare top-rated items",
];

export default function ShoppingCopilot() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<CopilotResult | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const askCopilot = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const question = query.trim();
    if (!question || isLoading) return;

    setIsLoading(true);
    setError("");
    try {
      const response = await fetch("/api/v1/ai/copilot", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: question }),
      });
      const responseText = await response.text();
      const contentType = response.headers.get("content-type") || "";
      let body: unknown;
      try {
        body = JSON.parse(responseText);
      } catch {
        const message =
          response.status === 404
            ? "The shopping assistant route was not found. Check the storefront API route configuration."
            : response.status >= 500
              ? "The shopping assistant backend is unavailable. Check that the API gateway and a catalog service are running."
              : `The shopping assistant returned an unexpected response (${contentType || "unknown content type"}).`;
        throw new Error(message);
      }

      if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw new Error("The shopping assistant returned an invalid response.");
      }
      const resultBody = body as {
        success?: unknown;
        message?: unknown;
        answer?: unknown;
        products?: unknown;
        agentic?: boolean;
        toolCalls?: any[];
      };
      if (!response.ok || resultBody.success !== true) {
        throw new Error(
          typeof resultBody.message === "string"
            ? resultBody.message
            : "The shopping assistant could not respond."
        );
      }
      if (typeof resultBody.answer !== "string" || !Array.isArray(resultBody.products)) {
        throw new Error("The shopping assistant returned an invalid response.");
      }
      // Normalize products to handle partial/legacy records gracefully
      const normalizedProducts = resultBody.products
        .map(normalizeCopilotProduct)
        .filter((p): p is CopilotProduct => p !== null);

      // If normalization failed for all products but we got some raw data, it's still an error
      if (resultBody.products.length > 0 && normalizedProducts.length === 0) {
        throw new Error("The shopping assistant returned incomplete catalog data.");
      }

      setResult({
        answer: resultBody.answer,
        products: normalizedProducts,
        agentic: resultBody.agentic,
        toolCalls: resultBody.toolCalls,
      });
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "The shopping assistant could not respond."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <aside className="fixed bottom-5 right-5 z-[70] flex flex-col items-end gap-3">
      {isOpen && (
        <section
          aria-label="ARJ AI Shopping Copilot"
          className="flex max-h-[min(78vh,680px)] w-[min(92vw,400px)] flex-col overflow-hidden rounded-2xl border border-cyan-400/40 bg-[#0B1526]/95 backdrop-blur-xl text-white shadow-[0_20px_60px_rgba(0,0,0,0.75)]"
        >
          <header className="flex items-center justify-between border-b border-cyan-400/30 bg-gradient-to-r from-[#0B192C] via-[#0F1D3A] to-[#0B1526] px-4 py-3 relative overflow-hidden">
            {/* Accent bar at top */}
            <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-cyan-500 via-sky-400 to-blue-600" />
            <div className="flex items-center gap-3 relative z-10">
              <span className="grid size-10 place-items-center rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 shadow-[0_0_15px_rgba(34,211,238,0.2)]">
                <Sparkles size={19} />
              </span>
              <div>
                <h2 className="text-sm font-bold text-white">ARJ AI Shopping Copilot</h2>
                <p className="text-[11px] text-cyan-300/80">
                  Catalog-grounded recommendations
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded-lg p-2 text-slate-300 hover:bg-cyan-500/10 hover:text-cyan-200 transition-colors"
              aria-label="Close shopping copilot"
            >
              <X size={18} />
            </button>
          </header>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            {!result && !error && (
              <div className="rounded-xl border border-cyan-400/20 bg-[#0F1D3A]/60 p-4">
                <p className="text-sm leading-6 text-slate-200">
                  Tell me what you need, your budget, or ask about a product&apos;s
                  listed return policy.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => setQuery(suggestion)}
                      className="rounded-full border border-cyan-400/30 px-3 py-1.5 text-left text-xs text-cyan-200 hover:bg-cyan-500/15 hover:border-cyan-400/60 transition-all"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isLoading && (
              <div className="space-y-2 animate-pulse">
                <div className="rounded-xl bg-cyan-500/10 border border-cyan-400/20 px-4 py-3 text-sm text-slate-200">
                  <div className="flex items-center gap-2">
                    <div className="size-2 rounded-full bg-cyan-400 animate-bounce" />
                    <span>Analyzing your request…</span>
                  </div>
                </div>
                <div className="h-20 rounded-xl bg-[#0F1D3A]/40 border border-cyan-400/10" />
                <div className="h-24 rounded-xl bg-[#0F1D3A]/40 border border-cyan-400/10" />
              </div>
            )}
            {error && (
              <div role="alert" className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">
                {error}
              </div>
            )}
            {result && (
              <>
                {/* Agent Tool Execution Trace (if agentic) */}
                {result.agentic && result.toolCalls && result.toolCalls.length > 0 && (
                  <div className="space-y-1.5 px-1">
                    {result.toolCalls.map((call, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-[10px] text-cyan-300/60 font-mono">
                        <div className="size-1 rounded-full bg-cyan-400/40" />
                        <span>EXECUTED: {call.tool.toUpperCase()}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Assistant answer bubble */}
                <div className="rounded-2xl bg-[#112038] border border-sky-400/25 p-4 shadow-[0_4px_16px_rgba(0,0,0,0.3)] group relative">
                  {result.agentic && (
                    <div className="absolute -top-2.5 -right-2.5 bg-gradient-to-br from-cyan-400 to-blue-500 text-[9px] font-bold px-2 py-0.5 rounded-full text-[#0B1526] shadow-lg">
                      AGENTIC AI
                    </div>
                  )}
                  <p className="text-sm leading-6 text-slate-100 whitespace-pre-wrap">
                    {result.answer}
                  </p>
                </div>
                {result.products.length > 0 && (
                  <div className="space-y-3">
                    {result.products.map((product) => (
                      <Link
                        key={product.id}
                        href={`/product/${encodeURIComponent(product.slug)}`}
                        className="flex gap-3 rounded-xl border border-sky-400/20 bg-[#0F1D3A]/60 p-3 transition-all duration-200 hover:border-cyan-400/60 hover:bg-[#112038]/80 hover:shadow-[0_8px_24px_rgba(34,211,238,0.15)]"
                      >
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt=""
                            className="size-[72px] shrink-0 rounded-lg bg-slate-800/50 object-cover border border-cyan-400/10"
                          />
                        ) : (
                          <span className="grid size-[72px] shrink-0 place-items-center rounded-lg bg-slate-800/50 text-slate-500 border border-cyan-400/10">
                            <Bot size={22} />
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-white">
                            {product.title}
                          </span>
                          <span className="mt-1 block text-xs text-cyan-300/80">
                            {product.shopName}
                          </span>
                          <span className="mt-2 flex items-center justify-between gap-2">
                            <span className="font-bold text-cyan-300 text-sm">
                              ৳{Number(product.price).toLocaleString("en-BD")}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs text-amber-300">
                              <Star size={13} fill="currentColor" />
                              {product.reviewCount > 0
                                ? `${Number(product.rating || 0).toFixed(1)} (${product.reviewCount})`
                                : "No reviews yet"}
                            </span>
                          </span>
                          <span className="mt-1 block text-[11px] text-emerald-300">
                            {product.inStock ? `In stock · ${product.stock} available` : "Out of stock"}
                          </span>
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <form onSubmit={askCopilot} className="border-t border-cyan-400/30 p-3 bg-[#0B192C]/50">
            <label htmlFor="arj-copilot-query" className="sr-only">
              Ask about products, budgets, or policies
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-cyan-400/30 bg-[#081426] p-1.5 pl-3 focus-within:border-cyan-400/60 focus-within:shadow-[0_0_0_2px_rgba(34,211,238,0.2)] transition-all duration-200">
              <input
                id="arj-copilot-query"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                maxLength={1000}
                placeholder="Ask about products or budget…"
                className="min-w-0 flex-1 bg-transparent py-2 text-sm text-white outline-none placeholder:text-slate-500"
              />
              <button
                type="submit"
                disabled={!query.trim() || isLoading}
                className="grid size-9 shrink-0 place-items-center rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 text-white font-medium shadow-[0_4px_16px_rgba(34,211,238,0.4)] transition-all duration-200 hover:from-sky-400 hover:to-blue-500 hover:shadow-[0_6px_20px_rgba(34,211,238,0.55)] hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100 disabled:hover:from-sky-500 disabled:hover:to-blue-600 disabled:hover:shadow-[0_4px_16px_rgba(34,211,238,0.4)]"
                aria-label="Send question"
              >
                <Send size={16} />
              </button>
            </div>
            <p className="mt-2 text-center text-[10px] text-slate-500">
              Recommendations and prices come from the live catalog.
            </p>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-label={isOpen ? "Collapse shopping copilot" : "Open shopping copilot"}
        className="flex items-center gap-2 rounded-full border border-cyan-400/70 bg-gradient-to-r from-sky-500 via-cyan-400 to-blue-600 px-5 py-3 text-sm font-bold text-white shadow-[0_0_25px_rgba(34,211,238,0.35),0_8px_32px_rgba(0,0,0,0.4)] transition-all duration-300 hover:shadow-[0_0_35px_rgba(34,211,238,0.5),0_12px_40px_rgba(0,0,0,0.5)] hover:scale-[1.02] active:scale-[0.98]"
      >
        <span className="grid size-8 place-items-center rounded-full bg-white/20 backdrop-blur-sm">
          <Bot size={19} />
        </span>
        <span className="hidden sm:inline">ARJ AI Copilot</span>
        {isOpen ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
      </button>
    </aside>
  );
}
