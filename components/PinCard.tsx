"use client";

import { useMemo, useState } from "react";
import { VegaChart } from "@/components/VegaChart";

export type Pin = {
  id: string;
  title: string;
  sql: string;
  chartSpec: unknown;
  pinnedAt: string;
  rows?: unknown[];
  row_count?: number;
  error?: string;
};

export function PinCard({ pin, onDelete }: { pin: Pin; onDelete: () => void }) {
  const liveSpec = useMemo(() => {
    if (!pin.chartSpec || typeof pin.chartSpec !== "object") return null;
    if (pin.error) return null;
    const base = pin.chartSpec as Record<string, unknown>;
    return { ...base, data: { values: pin.rows || [] } };
  }, [pin.chartSpec, pin.rows, pin.error]);
  const [showSql, setShowSql] = useState(false);

  return (
    <div className="flex flex-col rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-medium leading-snug text-zinc-800 dark:text-zinc-200">{pin.title}</h3>
        <button
          onClick={() => {
            if (confirm("Remove this pin?")) onDelete();
          }}
          aria-label="Delete pin"
          className="shrink-0 rounded p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-red-500 dark:hover:bg-zinc-800"
        >
          ×
        </button>
      </div>

      {pin.error ? (
        <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          SQL re-run failed: {pin.error}
        </div>
      ) : (
        <div className="mt-3 flex-1">{liveSpec && <VegaChart spec={liveSpec} />}</div>
      )}

      <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-400">
        <div className="flex items-center gap-2">
          <span>{pin.row_count != null ? `${pin.row_count} rows` : "—"}</span>
          <span aria-hidden>·</span>
          <span title={pin.pinnedAt}>{formatRelative(pin.pinnedAt)}</span>
        </div>
        <button
          onClick={() => setShowSql(s => !s)}
          className="transition hover:text-zinc-600 dark:hover:text-zinc-300"
        >
          {showSql ? "hide SQL" : "show SQL"}
        </button>
      </div>
      {showSql && (
        <pre className="mt-2 max-h-40 overflow-auto rounded bg-zinc-50 px-3 py-2 font-mono text-[11px] text-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">{pin.sql}</pre>
      )}
    </div>
  );
}

function formatRelative(iso: string): string {
  const t = new Date(iso).getTime();
  if (isNaN(t)) return "";
  const diffMs = Date.now() - t;
  const sec = Math.round(diffMs / 1000);
  if (sec < 60) return "just now";
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.round(hr / 24);
  if (day < 30) return `${day}d ago`;
  return new Date(iso).toLocaleDateString();
}
