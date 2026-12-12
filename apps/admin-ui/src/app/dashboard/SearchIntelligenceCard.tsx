"use client";

import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import {
  BarChart2,
  Brain,
  Search,
  AlertTriangle,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Zap,
  XCircle,
} from "lucide-react";
import { useState } from "react";

type SearchAnalytics = {
  totalSearches: number;
  semanticHitRate: number;
  lexicalHitRate: number;
  hybridHitRate: number;
  zeroResultRate: number;
  avgLatencyMs: number;
  topZeroQueries: { query: string; count: number }[];
  searchModeDistribution: { mode: string; count: number }[];
};

type ZeroResultQuery = {
  query: string;
  normalizedQuery: string;
  intentTags: string[];
  searchMode: string;
  createdAt: string;
  userId?: string;
  sessionKey?: string;
};

const API_BASE = "/api/admin/search";

const fetchSearchAnalytics = async (): Promise<SearchAnalytics> => {
  const response = await axios.get<{ success: boolean; analytics: SearchAnalytics }>(
    `${API_BASE}/analytics`,
    { withCredentials: true }
  );
  return response.data.analytics || {
    totalSearches: 0,
    semanticHitRate: 0,
    lexicalHitRate: 0,
    hybridHitRate: 0,
    zeroResultRate: 0,
    avgLatencyMs: 0,
    topZeroQueries: [],
    searchModeDistribution: [],
  };
};

const fetchZeroResultQueries = async (): Promise<ZeroResultQuery[]> => {
  const response = await axios.get<{ success: boolean; queries: ZeroResultQuery[] }>(
    `${API_BASE}/zero-results?limit=50`,
    { withCredentials: true }
  );
  return response.data.queries || [];
};

const triggerReindex = async (): Promise<{ processed: number; failed: number }> => {
  const response = await axios.post<{ success: boolean; processed: number; failed: number }>(
    `${API_BASE}/reindex`,
    {},
    { withCredentials: true }
  );
  return { processed: response.data.processed || 0, failed: response.data.failed || 0 };
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-US", {
    notation: value >= 1000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(value || 0);

const formatPercent = (value: number) =>
  `${value.toFixed(1)}%`;

const StatCard = ({
  label,
  value,
  icon: Icon,
  color,
  trend,
  trendLabel,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  color: string;
  trend?: "up" | "down" | "neutral";
  trendLabel?: string;
}) => (
  <div className="rounded-xl border border-[#16203a] bg-[#050810] p-6 shadow-[0_0_0_1px_rgba(36,87,223,0.03)] transition duration-150 hover:border-[#1f3260] hover:bg-[#071021]">
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-[13px] font-semibold text-[#8d95aa]">{label}</p>
        <p className="mt-2 text-[28px] font-bold leading-none text-[#f4f6fb]">{value}</p>
        {trend && trendLabel && (
          <p className="mt-2 flex items-center gap-1 text-[12px] font-semibold">
            <span className={trend === "up" ? "text-[#58d47a]" : trend === "down" ? "text-[#ff767f]" : "text-[#f4c84b]"}>
              {trend === "up" && <TrendingUp size={12} />}
              {trend === "down" && <TrendingDown size={12} />}
              {trend === "neutral" && <Zap size={12} />}
            </span>
            <span className={trend === "up" ? "text-[#58d47a]" : trend === "down" ? "text-[#ff767f]" : "text-[#f4c84b]"}>
              {trendLabel}
            </span>
          </p>
        )}
      </div>
      <div
        className="flex h-12 w-12 items-center justify-center rounded-lg"
        style={{ backgroundColor: `${color}20` }}
      >
        <Icon size={22} style={{ color }} />
      </div>
    </div>
  </div>
);

const MetricBar = ({
  label,
  value,
  max,
  color,
  icon: Icon,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
  icon: React.ComponentType<{ size?: number }>;
}) => {
  const percentage = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[13px] font-semibold">
        <div className="flex items-center gap-2 text-[#d8dce7]">
          <Icon size={14} style={{ color }} />
          <span>{label}</span>
        </div>
        <span className="text-[#7f8aa1]">{formatPercent(value)}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[#111a2c]">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${Math.max(percentage, 4)}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
};

const EmptyState = ({ text, icon: Icon }: { text: string; icon: React.ComponentType<{ size?: number }> }) => (
  <div className="rounded-xl border border-dashed border-[#19233b] bg-[#03050a] px-6 py-12 text-center">
    <Icon size={32} className="mx-auto text-[#3a4358]" />
    <p className="mt-4 text-[14px] font-semibold text-[#737b90]">{text}</p>
  </div>
);

export default function SearchIntelligenceCard() {
  const [isReindexing, setIsReindexing] = useState(false);
  const [reindexResult, setReindexResult] = useState<{ processed: number; failed: number } | null>(null);

  const { data: analytics, isLoading: analyticsLoading, isError: analyticsError, refetch: refetchAnalytics } = useQuery({
    queryKey: ["search-analytics"],
    queryFn: fetchSearchAnalytics,
    staleTime: 30000,
    refetchInterval: 60000,
  });

  const { data: zeroQueries, isLoading: zeroLoading, refetch: refetchZeroQueries } = useQuery({
    queryKey: ["zero-result-queries"],
    queryFn: fetchZeroResultQueries,
    staleTime: 30000,
    refetchInterval: 60000,
  });

  const handleReindex = async () => {
    setIsReindexing(true);
    try {
      const result = await triggerReindex();
      setReindexResult(result);
      // Refresh analytics after reindex
      await Promise.all([refetchAnalytics(), refetchZeroQueries()]);
    } catch (error) {
      console.error("Reindex failed:", error);
    } finally {
      setIsReindexing(false);
    }
  };

  const a = analytics || {
    totalSearches: 0,
    semanticHitRate: 0,
    lexicalHitRate: 0,
    hybridHitRate: 0,
    zeroResultRate: 0,
    avgLatencyMs: 0,
    topZeroQueries: [],
    searchModeDistribution: [],
  };

  const maxModeCount = Math.max(...a.searchModeDistribution.map((m) => m.count), 1);

  return (
    <div className="rounded-xl border border-[#101a31] bg-[#050810] p-7">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h2 className="flex items-center gap-2 text-[22px] font-semibold leading-6 text-[#f1f2f4]">
            <Brain size={22} className="text-[#7c5cff]" />
            Search Intelligence
          </h2>
          <p className="mt-2 text-[14px] font-semibold text-[#747c90]">
            Semantic vs lexical hit rates, zero-result queries & unmet demand analysis
          </p>
        </div>

        <button
          type="button"
          onClick={handleReindex}
          disabled={isReindexing}
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0b0f19] px-5 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <RefreshCw size={17} className={isReindexing ? "animate-spin" : ""} />
          {isReindexing ? "Re-indexing..." : "Re-index All Products"}
        </button>
      </div>

      {reindexResult && (
        <div className="mb-6 rounded-lg border border-[#2f8f4e]/50 bg-[#10331f]/50 px-4 py-3 text-sm font-semibold text-[#6ee083]">
          Re-index complete: {reindexResult.processed} processed, {reindexResult.failed} failed
        </div>
      )}

      {/* Key Metrics Grid */}
      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-4 mb-8">
        <StatCard
          label="Total Searches (30d)"
          value={formatNumber(a.totalSearches)}
          icon={Search}
          color="#2457df"
        />
        <StatCard
          label="Semantic Hit Rate"
          value={formatPercent(a.semanticHitRate)}
          icon={Brain}
          color="#7c5cff"
          trend={a.semanticHitRate > 50 ? "up" : a.semanticHitRate > 20 ? "neutral" : "down"}
          trendLabel={a.semanticHitRate > 50 ? "Strong" : a.semanticHitRate > 20 ? "Moderate" : "Needs indexing"}
        />
        <StatCard
          label="Hybrid Hit Rate"
          value={formatPercent(a.hybridHitRate)}
          icon={Zap}
          color="#e18b26"
          trend={a.hybridHitRate > 60 ? "up" : "neutral"}
          trendLabel={a.hybridHitRate > 60 ? "Optimal" : "Building"}
        />
        <StatCard
          label="Zero-Result Rate"
          value={formatPercent(a.zeroResultRate)}
          icon={XCircle}
          color="#e18b26"
          trend={a.zeroResultRate < 15 ? "up" : a.zeroResultRate < 30 ? "neutral" : "down"}
          trendLabel={a.zeroResultRate < 15 ? "Low unmet demand" : a.zeroResultRate < 30 ? "Moderate" : "High unmet demand"}
        />
      </section>

      {/* Search Mode Distribution & Latency */}
      <section className="grid gap-6 xl:grid-cols-2 mb-8">
        <div className="rounded-xl border border-[#16203a] bg-[#050810] p-6">
          <h3 className="flex items-center gap-2 text-[16px] font-semibold text-[#f1f2f4]">
            <BarChart2 size={18} className="text-[#2457df]" />
            Search Mode Distribution
          </h3>
          <p className="mt-1 text-[13px] font-semibold text-[#747c90]">
            How users are searching across modes
          </p>
          <div className="mt-6 space-y-4">
            {a.searchModeDistribution.length > 0 ? (
              a.searchModeDistribution.map((mode) => (
                <MetricBar
                  key={mode.mode}
                  label={mode.mode.charAt(0).toUpperCase() + mode.mode.slice(1)}
                  value={mode.count}
                  max={maxModeCount}
                  color={
                    mode.mode === "semantic"
                      ? "#7c5cff"
                      : mode.mode === "hybrid"
                      ? "#e18b26"
                      : "#18a058"
                  }
                  icon={
                    mode.mode === "semantic"
                      ? Brain
                      : mode.mode === "hybrid"
                      ? Zap
                      : Search
                  }
                />
              ))
            ) : (
              <EmptyState text="No search data yet" icon={Search} />
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#16203a] bg-[#050810] p-6">
          <h3 className="flex items-center gap-2 text-[16px] font-semibold text-[#f1f2f4]">
            <Zap size={18} className="text-[#e18b26]" />
            Performance Metrics
          </h3>
          <p className="mt-1 text-[13px] font-semibold text-[#747c90]">
            Average latency and hit rates by mode
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-[#16203a] bg-[#081022] p-4">
              <p className="text-[12px] font-semibold text-[#80889a]">Avg Latency</p>
              <p className="mt-1 text-[28px] font-bold text-[#f5f7fb]">
                {a.avgLatencyMs.toFixed(0)}ms
              </p>
            </div>
            <div className="rounded-lg border border-[#16203a] bg-[#081022] p-4">
              <p className="text-[12px] font-semibold text-[#80889a]">Lexical Hit Rate</p>
              <p className="mt-1 text-[28px] font-bold text-[#6ee083]">
                {formatPercent(a.lexicalHitRate)}
              </p>
            </div>
            <div className="rounded-lg border border-[#16203a] bg-[#081022] p-4">
              <p className="text-[12px] font-semibold text-[#80889a]">Semantic Hit Rate</p>
              <p className="mt-1 text-[28px] font-bold text-[#9db7ff]">
                {formatPercent(a.semanticHitRate)}
              </p>
            </div>
            <div className="rounded-lg border border-[#16203a] bg-[#081022] p-4">
              <p className="text-[12px] font-semibold text-[#80889a]">Hybrid Hit Rate</p>
              <p className="mt-1 text-[28px] font-bold text-[#ffd957]">
                {formatPercent(a.hybridHitRate)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Zero-Result Queries (Unmet Demand) */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="flex items-center gap-2 text-[16px] font-semibold text-[#f1f2f4]">
              <AlertTriangle size={18} className="text-[#ff767f]" />
              Zero-Result Queries (Unmet Demand)
            </h3>
            <p className="mt-1 text-[13px] font-semibold text-[#747c90]">
              Top queries returning no results — signals for new inventory or catalog gaps
            </p>
          </div>
          {zeroQueries && zeroQueries.length > 0 && (
            <span className="rounded-full border border-[#2f8f4e]/50 bg-[#10331f]/50 px-3 py-1 text-[12px] font-semibold text-[#6ee083]">
              {zeroQueries.length} unique queries
            </span>
          )}
        </div>

        {zeroLoading ? (
          <div className="rounded-xl border border-[#16203a] bg-[#050810] p-6">
            <div className="space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="skeleton-shimmer h-12 rounded-lg" />
              ))}
            </div>
          </div>
        ) : zeroQueries && zeroQueries.length > 0 ? (
          <div className="rounded-xl border border-[#16203a] bg-[#050810] overflow-hidden">
            <table className="w-full border-collapse text-left text-[14px] font-semibold">
              <thead>
                <tr className="h-[52px] bg-[#0b1122] text-[#cfd3df]">
                  <th className="px-5">Query</th>
                  <th className="px-5">Normalized</th>
                  <th className="px-5">Intent Tags</th>
                  <th className="px-5">Mode</th>
                  <th className="px-5">Date</th>
                </tr>
              </thead>
              <tbody>
                {zeroQueries.slice(0, 20).map((query, index) => (
                  <tr
                    key={`${query.normalizedQuery}-${index}`}
                    className="h-[58px] border-t border-[#11172b] text-[#b8bcc8] transition duration-150 hover:bg-[#080f1d]"
                  >
                    <td className="px-5 text-[#e1e4eb] font-mono text-sm">{query.query}</td>
                    <td className="px-5 text-[#aeb3c0] font-mono text-sm">{query.normalizedQuery}</td>
                    <td className="px-5">
                      <div className="flex flex-wrap gap-1">
                        {query.intentTags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex h-5 items-center rounded-full border border-[#2a3a5a] bg-[#0d1526] px-2 text-[10px] font-bold text-[#7da0ff]"
                          >
                            {tag}
                          </span>
                        ))}
                        {query.intentTags.length > 3 && (
                          <span className="inline-flex h-5 items-center rounded-full border border-[#2a3a5a] bg-[#0d1526] px-2 text-[10px] font-bold text-[#737b90]">
                            +{query.intentTags.length - 3}
                          </span>
                        )}
                        {query.intentTags.length === 0 && (
                          <span className="text-[11px] text-[#5a6278]">—</span>
                        )}
                      </div>
                    </td>
                    <td className="px-5">
                      <span
                        className={`inline-flex h-6 items-center rounded-full border px-2 text-[11px] font-bold ${
                          query.searchMode === "semantic"
                            ? "border-[#7c5cff]/50 bg-[#7c5cff]/10 text-[#9db7ff]"
                            : query.searchMode === "hybrid"
                            ? "border-[#e18b26]/50 bg-[#e18b26]/10 text-[#ffd957]"
                            : "border-[#18a058]/50 bg-[#18a058]/10 text-[#6ee083]"
                        }`}
                      >
                        {query.searchMode}
                      </span>
                    </td>
                    <td className="px-5 text-[#7b8497]">
                      {new Date(query.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {zeroQueries.length > 20 && (
              <div className="border-t border-[#121d34] px-5 py-4 text-center text-[13px] font-semibold text-[#7b8497]">
                Showing 20 of {zeroQueries.length} zero-result queries
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#19233b] bg-[#03050a] px-6 py-12 text-center">
            <AlertTriangle size={32} className="mx-auto text-[#3a4358]" />
            <p className="mt-4 text-[14px] font-semibold text-[#737b90]">
              No zero-result queries found
            </p>
            <p className="mt-1 text-[13px] text-[#5a6278]">
              All searches are returning results — great catalog coverage!
            </p>
          </div>
        )}

        {/* Top Zero Queries Summary */}
        {a.topZeroQueries && a.topZeroQueries.length > 0 && (
          <div className="mt-6 rounded-xl border border-[#16203a] bg-[#050810] p-6">
            <h4 className="flex items-center gap-2 text-[15px] font-semibold text-[#f1f2f4]">
              <TrendingUp size={16} className="text-[#58d47a]" />
              Most Frequent Zero-Result Queries (30d)
            </h4>
            <div className="mt-4 flex flex-wrap gap-2">
              {a.topZeroQueries.slice(0, 10).map((item, index) => (
                <span
                  key={`${item.query}-${index}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#2a3a5a] bg-[#0d1526] px-3 py-1.5 text-sm font-semibold text-[#cbd5e1]"
                >
                  <span className="font-mono text-[#9db7ff]">"{item.query}"</span>
                  <span className="rounded-full bg-[#2457df]/20 px-2 text-[11px] font-bold text-[#58d47a]">
                    {item.count}x
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}