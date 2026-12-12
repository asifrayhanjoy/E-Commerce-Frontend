"use client";

import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import {
  DollarSign,
  TrendingUp,
  ShieldCheck,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import type { ReactNode } from "react";

type TelemetryData = {
  totalRecoveredCartRevenue: number;
  cartRecoveryConversionRate: number;
  activeMarginGuardedOptimizations: number;
  netMarginProtected: number;
  revenueTrend?: {
    current: number;
    previous: number;
  };
  conversionTrend?: {
    current: number;
    previous: number;
  };
  optimizationsTrend?: {
    current: number;
    previous: number;
  };
  marginProtectedTrend?: {
    current: number;
    previous: number;
  };
};

const API_URL = "/api/admin/growth/telemetry";

const fetchTelemetry = async () => {
  const response = await axios.get<{
    data?: TelemetryData;
    telemetry?: TelemetryData;
  }>(API_URL, {
    withCredentials: true,
  });
  return response.data.data || response.data.telemetry || null;
};

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value || 0);
};

const formatNumber = (value: number) => {
  return new Intl.NumberFormat("en-US").format(value || 0);
};

const formatPercent = (value: number) => {
  return `${(value || 0).toFixed(1)}%`;
};

const getTrendDirection = (
  current: number,
  previous: number
): { direction: "up" | "down" | "neutral"; percent: number } => {
  if (previous === 0) return { direction: "neutral", percent: 0 };
  const change = ((current - previous) / Math.abs(previous)) * 100;
  return {
    direction: change > 0 ? "up" : change < 0 ? "down" : "neutral",
    percent: Math.abs(change),
  };
};

const TrendIndicator = ({
  current,
  previous,
  label,
  formatValue,
}: {
  current: number;
  previous: number;
  label: string;
  formatValue: (v: number) => string;
}) => {
  const { direction, percent } = getTrendDirection(current, previous);

  if (direction === "neutral") {
    return (
      <div className="flex items-center gap-1 text-[11px] font-semibold text-[#7b8497]">
        <span>{label}: {formatValue(current)}</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <span className="text-[11px] font-semibold text-[#7b8497]">
        {label}: {formatValue(current)}
      </span>
      {direction === "up" ? (
        <span className="flex items-center gap-0.5 text-[11px] font-semibold text-[#6ee083]">
          <ArrowUpRight size={10} />
          {percent.toFixed(1)}%
        </span>
      ) : (
        <span className="flex items-center gap-0.5 text-[11px] font-semibold text-[#ff767f]">
          <ArrowDownRight size={10} />
          {percent.toFixed(1)}%
        </span>
      )}
    </div>
  );
};

const MetricCard = ({
  title,
  value,
  icon: Icon,
  iconColor,
  trend,
  formatValue,
}: {
  title: string;
  value: number;
  icon: ReactNode;
  iconColor: string;
  trend?: { current: number; previous: number };
  formatValue: (v: number) => string;
}) => {
  return (
    <div className="rounded-md border border-[#101a31] bg-[#050810] p-5 shadow-[0_0_0_1px_rgba(36,87,223,0.03)] transition duration-150 hover:border-[#1f3260] hover:bg-[#071021]">
      <div className="flex items-center justify-between gap-4">
        <span className="text-[13px] font-semibold text-[#8d95aa]">{title}</span>
        <span
          className="flex h-9 w-9 items-center justify-center rounded-md text-[15px] font-bold text-white"
          style={{ backgroundColor: iconColor }}
        >
          {icon}
        </span>
      </div>
      <p className="mt-5 text-[30px] font-bold leading-none text-[#f4f6fb]">
        {formatValue(value)}
      </p>
      {trend && (
        <TrendIndicator
          current={trend.current}
          previous={trend.previous}
          label="vs prev"
          formatValue={formatValue}
        />
      )}
    </div>
  );
};

const ExecutiveTelemetryCard = () => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-growth-telemetry"],
    queryFn: fetchTelemetry,
    staleTime: 0,
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
  });

  const telemetry = data as TelemetryData | null;

  if (isLoading) {
    return (
      <div className="rounded-md border border-[#101a31] bg-[#050810] p-7">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-[22px] font-semibold leading-6 text-[#f1f2f4]">
              Executive Revenue & Conversion Telemetry
            </h2>
            <p className="mt-2 text-[14px] font-semibold text-[#747c90]">
              AI Growth Platform KPIs
            </p>
          </div>
        </div>
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="rounded-md border border-[#101a31] bg-[#050810] p-5 animate-pulse">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[#8d95aa]">Loading...</span>
                <div className="h-9 w-9 rounded-md bg-[#101a31]" />
              </div>
              <div className="mt-5 h-8 w-3/4 bg-[#101a31] rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (isError || !telemetry) {
    return (
      <div className="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-300">
        Telemetry data could not be loaded.
      </div>
    );
  }

  return (
    <div className="rounded-md border border-[#101a31] bg-[#050810] p-7">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-[22px] font-semibold leading-6 text-[#f1f2f4]">
            Executive Revenue & Conversion Telemetry
          </h2>
          <p className="mt-2 text-[14px] font-semibold text-[#747c90]">
            AI Growth Platform KPIs — Real-time
          </p>
        </div>
        <div className="rounded-md border border-[#16223f] bg-[#0a1122] px-4 py-3 text-right">
          <p className="text-[12px] font-semibold text-[#80889a]">
            Last updated: {new Date().toLocaleTimeString()}
          </p>
        </div>
      </div>

      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Total Recovered Cart Revenue"
          value={telemetry.totalRecoveredCartRevenue}
          icon={<DollarSign size={18} />}
          iconColor="#2457df"
          trend={telemetry.revenueTrend}
          formatValue={formatCurrency}
        />
        <MetricCard
          title="Cart Recovery Conversion Rate"
          value={telemetry.cartRecoveryConversionRate}
          icon={<TrendingUp size={18} />}
          iconColor="#18a058"
          trend={telemetry.conversionTrend}
          formatValue={formatPercent}
        />
        <MetricCard
          title="Active Margin-Guarded Price Optimizations"
          value={telemetry.activeMarginGuardedOptimizations}
          icon={<ShieldCheck size={18} />}
          iconColor="#7c5cff"
          trend={telemetry.optimizationsTrend}
          formatValue={formatNumber}
        />
        <MetricCard
          title="Net Margin Protected"
          value={telemetry.netMarginProtected}
          icon={<Activity size={18} />}
          iconColor="#e18b26"
          trend={telemetry.marginProtectedTrend}
          formatValue={formatCurrency}
        />
      </section>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-md border border-[#101a31] bg-[#050810] p-5">
          <h3 className="text-[15px] font-semibold text-[#f1f2f4]">Insights</h3>
          <div className="mt-4 grid gap-3 text-[13px] font-semibold">
            <div className="flex items-center gap-2 text-[#6ee083]">
              <ShieldCheck size={14} />
              <span>
                {telemetry.activeMarginGuardedOptimizations} active price optimizations protecting margins
              </span>
            </div>
            <div className="flex items-center gap-2 text-[#f4c84b]">
              <DollarSign size={14} />
              <span>
                {formatCurrency(telemetry.totalRecoveredCartRevenue)} recovered through smart cart incentives
              </span>
            </div>
            <div className="flex items-center gap-2 text-[#4d7cff]">
              <TrendingUp size={14} />
              <span>
                {formatPercent(telemetry.cartRecoveryConversionRate)} conversion rate on recovery offers
              </span>
            </div>
            <div className="flex items-center gap-2 text-[#e18b26]">
              <Activity size={14} />
              <span>
                {formatCurrency(telemetry.netMarginProtected)} net margin preserved by 85% floor guard
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-md border border-[#101a31] bg-[#050810] p-5">
          <h3 className="text-[15px] font-semibold text-[#f1f2f4]">Quick Actions</h3>
          <div className="mt-4 grid gap-2">
            <button className="w-full px-4 py-3 rounded-md border border-[#16223f] bg-[#0a1122] text-left text-[13px] font-semibold text-[#d8dce7] hover:border-[#2457df] hover:bg-[#0f1a33] transition flex items-center justify-between">
              <span className="flex items-center gap-2">
                <TrendingUp size={16} className="text-[#2457df]" />
                View Pricing Recommendations
              </span>
              <ArrowUpRight size={14} className="text-[#7b8497]" />
            </button>
            <button className="w-full px-4 py-3 rounded-md border border-[#16223f] bg-[#0a1122] text-left text-[13px] font-semibold text-[#d8dce7] hover:border-[#18a058] hover:bg-[#0f1a33] transition flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Activity size={16} className="text-[#18a058]" />
                View Cart Recovery Events
              </span>
              <ArrowUpRight size={14} className="text-[#7b8497]" />
            </button>
            <button className="w-full px-4 py-3 rounded-md border border-[#16223f] bg-[#0a1122] text-left text-[13px] font-semibold text-[#d8dce7] hover:border-[#7c5cff] hover:bg-[#0f1a33] transition flex items-center justify-between">
              <span className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-[#7c5cff]" />
                Configure Margin Floor
              </span>
              <ArrowUpRight size={14} className="text-[#7b8497]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExecutiveTelemetryCard;