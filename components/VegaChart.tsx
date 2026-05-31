"use client";

import { useEffect, useRef } from "react";

export function VegaChart({ spec }: { spec: object }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let view: { finalize?: () => void } | null = null;
    (async () => {
      const vegaEmbed = (await import("vega-embed")).default;
      if (cancelled || !ref.current) return;
      const isDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
      const sized = {
        ...spec,
        width: "container",
        autosize: { type: "fit-x", contains: "padding" },
      };
      const result = await vegaEmbed(ref.current, sized as object, {
        actions: false,
        theme: isDark ? "dark" : undefined,
      });
      view = result.view as unknown as { finalize?: () => void };
    })().catch((e) => {
      if (!cancelled && ref.current) {
        ref.current.innerHTML = `<div class="text-xs text-red-500">chart error: ${escapeHtml(String(e))}</div>`;
      }
    });
    return () => {
      cancelled = true;
      try {
        view?.finalize?.();
      } catch {}
    };
  }, [spec]);

  return <div ref={ref} className="w-full overflow-x-auto" />;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
