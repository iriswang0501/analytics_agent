"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PinCard, type Pin } from "@/components/PinCard";
import { Logo } from "@/components/Logo";

export default function DashboardPage() {
  const [pins, setPins] = useState<Pin[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await fetch("/api/dashboard", { cache: "no-store" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
      setPins(d.pins || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function remove(id: string) {
    await fetch("/api/dashboard", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    await load();
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-zinc-200 bg-white/80 px-6 py-3 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xs text-zinc-500 transition hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              <Logo size={20} />
              <span>← Chat</span>
            </Link>
            <div className="h-4 w-px bg-zinc-300 dark:bg-zinc-700" />
            <div>
              <h1 className="text-sm font-semibold tracking-tight">Dashboard</h1>
              <p className="text-[11px] text-zinc-500">Live data · SQL re-runs each open</p>
            </div>
          </div>
          <button
            onClick={refresh}
            disabled={refreshing}
            className="rounded-md border border-zinc-200 px-2.5 py-1 text-xs text-zinc-700 transition hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300"
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-6">
        {loading ? (
          <p className="text-sm text-zinc-400">Loading…</p>
        ) : error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
            {error}
          </div>
        ) : pins.length === 0 ? (
          <div className="mt-16 text-center">
            <p className="text-sm text-zinc-500">No pins yet.</p>
            <p className="mt-2 text-xs text-zinc-400">
              Go back to{" "}
              <Link href="/" className="underline hover:text-zinc-700 dark:hover:text-zinc-200">
                chat
              </Link>
              , ask a question, and click 📌 on the answer to pin it here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {pins.map(p => (
              <PinCard key={p.id} pin={p} onDelete={() => remove(p.id)} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
