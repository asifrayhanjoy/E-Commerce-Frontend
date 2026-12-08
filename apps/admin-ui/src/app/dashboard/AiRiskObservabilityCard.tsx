"use client";

import { useQuery } from "@tanstack/react-query";
import axios from "axios";

type RiskAlert = {
  id: string;
  riskScore: number;
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  triggeredRules: string[];
  decision: "ALLOW" | "REVIEW" | "BLOCK";
  currency: string;
  orderValue: number;
  createdAt: string;
};

type ObservabilityData = {
  copilot: {
    queriesServed: number;
    groundedHitRate: number;
    averageLatencyMs: number;
  };
  riskAlerts: RiskAlert[];
};

const fetchObservability = async () => {
  const response = await axios.get<ObservabilityData>(
    "/api/admin/observability",
    { withCredentials: true }
  );
  return response.data;
};

const Metric = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-md border border-[#121d34] bg-[#080d19] px-4 py-3">
    <p className="text-[22px] font-bold text-[#f4f6fb]">{value}</p>
    <p className="mt-1 text-[12px] font-semibold text-[#7b8497]">{label}</p>
  </div>
);

export default function AiRiskObservabilityCard() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-ai-risk-observability"],
    queryFn: fetchObservability,
    staleTime: 15_000,
    refetchInterval: 30_000,
  });

  return (
    <section className="mt-6 rounded-md border border-[#101a31] bg-[#050810] p-7">
      <div>
        <h2 className="text-[22px] font-semibold leading-6 text-[#f1f2f4]">
          AI &amp; Order Risk Observability
        </h2>
        <p className="mt-2 text-[14px] font-semibold text-[#747c90]">
          Grounded storefront assistance and checkout risk signals · 24 hours
        </p>
      </div>

      {data ? (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <Metric
              label="Copilot queries served"
              value={String(data.copilot.queriesServed)}
            />
            <Metric
              label="Grounded hit rate"
              value={`${data.copilot.groundedHitRate}%`}
            />
            <Metric
              label="Average latency"
              value={`${data.copilot.averageLatencyMs} ms`}
            />
          </div>
          <div className="mt-6">
            <h3 className="text-sm font-bold text-[#dce3f0]">
              Recent review / block alerts
            </h3>
            {data.riskAlerts.length ? (
              <div className="mt-3 space-y-2">
                {data.riskAlerts.map((alert) => (
                  <article
                    key={alert.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#17223a] bg-[#080d19] px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#edf2fb]">
                        {alert.decision} · Risk {alert.riskScore}/100
                      </p>
                      <p className="mt-1 text-xs text-[#8994a9]">
                        {alert.triggeredRules.join(", ") || "No rule details"} ·{" "}
                        {new Date(alert.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#b8c2d6]">
                      {alert.currency} {alert.orderValue.toFixed(2)}
                    </span>
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-[#7b8497]">
                No high-risk checkout alerts in this period.
              </p>
            )}
          </div>
        </>
      ) : (
        <p className="mt-5 text-sm font-medium text-[#7b8497]">
          {isLoading
            ? "Loading AI and risk metrics…"
            : isError
              ? "AI and risk metrics could not be loaded."
              : "No observability data is available."}
        </p>
      )}
    </section>
  );
}
