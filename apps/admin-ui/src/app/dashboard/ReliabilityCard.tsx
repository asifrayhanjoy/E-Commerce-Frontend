"use client";

import { useQuery } from "@tanstack/react-query";
import axios from "axios";

type ReliabilityMetrics = {
  pending: number;
  processing: number;
  completed: number;
  deadLetter: number;
  oldestPendingAt: string | null;
  oldestPendingEventType: string | null;
  auditLogsLast24Hours: number;
};

const fetchReliability = async () => {
  const response = await axios.get<{
    metrics: ReliabilityMetrics;
  }>("/api/admin/reliability", { withCredentials: true });

  return response.data.metrics;
};

const Metric = ({ label, value }: { label: string; value: number }) => (
  <div className="rounded-md border border-[#121d34] bg-[#080d19] px-4 py-3">
    <p className="text-[22px] font-bold text-[#f4f6fb]">{String(value)}</p>
    <p className="mt-1 text-[12px] font-semibold text-[#7b8497]">{label}</p>
  </div>
);

export default function ReliabilityCard() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-reliability"],
    queryFn: fetchReliability,
    staleTime: 15_000,
    refetchInterval: 30_000,
  });

  const status = isError
    ? "Unavailable"
    : data?.deadLetter
      ? "Needs attention"
      : "Healthy";

  return (
    <section className="mt-6 rounded-md border border-[#101a31] bg-[#050810] p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[22px] font-semibold leading-6 text-[#f1f2f4]">
            System Reliability
          </h2>
          <p className="mt-2 text-[14px] font-semibold text-[#747c90]">
            Outbox delivery and audit activity
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-xs font-bold ${
            status === "Healthy"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : status === "Needs attention"
                ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                : "border-slate-500/30 bg-slate-500/10 text-slate-300"
          }`}
        >
          {isLoading ? "Loading" : status}
        </span>
      </div>

      {data ? (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Pending" value={data.pending} />
            <Metric label="Processing" value={data.processing} />
            <Metric label="Dead letter" value={data.deadLetter} />
            <Metric label="Audit entries · 24h" value={data.auditLogsLast24Hours} />
          </div>
          <p className="mt-4 text-xs font-medium text-[#7b8497]">
            Completed events: {String(data.completed)}
            {data.oldestPendingAt
              ? ` · Oldest pending: ${data.oldestPendingEventType || "event"} at ${data.oldestPendingAt}`
              : " · No pending events"}
          </p>
        </>
      ) : (
        <p className="mt-5 text-sm font-medium text-[#7b8497]">
          {isLoading
            ? "Loading reliability metrics…"
            : "Reliability metrics could not be loaded."}
        </p>
      )}
    </section>
  );
}
