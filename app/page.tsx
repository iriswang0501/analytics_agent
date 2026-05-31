"use client";

import { useState, useRef, useEffect, useCallback, useMemo, memo } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { VegaChart } from "@/components/VegaChart";
import { Logo } from "@/components/Logo";

type Trace = {
  type: "tool_use" | "tool_result";
  id?: string;
  name?: string;
  input?: unknown;
  summary?: string;
};

type Message = {
  role: "user" | "assistant";
  content: string;
  trace?: Trace[];
  followUps?: string[];
};

type SchemaTable = {
  name: string;
  row_count: number;
  columns: { name: string; type: string; primary_key: boolean }[];
};

type ContextItem = {
  name: string;
  content: string;
  size: number;
};


const SUGGESTED = [
  "How did monthly revenue trend across Instagram / TikTok / YouTube over the last 6 months?",
  "Plot CPM vs CTR by creator — which creators are bargains (high engagement, low cost)?",
  "What share of total advertiser spend came from each industry? Which 2-3 dominate?",
  "Heatmap of advertiser spend by industry x platform — where is the money concentrated?",
];

export default function Page() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [schema, setSchema] = useState<SchemaTable[]>([]);
  const [context, setContext] = useState<ContextItem[]>([]);
  const [pinCount, setPinCount] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  const reloadContext = useCallback(async () => {
    try {
      const r = await fetch("/api/context");
      const d = await r.json();
      setContext(d.items || []);
    } catch {}
  }, []);

  const reloadPinCount = useCallback(async () => {
    try {
      const r = await fetch("/api/dashboard");
      const d = await r.json();
      setPinCount((d.pins || []).length);
    } catch {}
  }, []);

  useEffect(() => {
    fetch("/api/schema")
      .then(r => r.json())
      .then(d => setSchema(d.tables || []))
      .catch(() => {});
    reloadContext();
    reloadPinCount();
  }, [reloadContext, reloadPinCount]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  const send = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    const next: Message[] = [...messages, { role: "user", content: trimmed }];
    setMessages(next);
    setInput("");
    setLoading(true);
    setError(null);

    // Add an empty assistant placeholder for streaming into
    const assistantIndex = next.length;
    setMessages([...next, { role: "assistant", content: "", trace: [] }]);

    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.map(({ role, content }) => ({ role, content })) }),
      });
      if (!r.ok || !r.body) {
        const errData = await r.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP ${r.status}`);
      }

      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";

      const update = (mutator: (m: Message) => Message) => {
        setMessages(prev => prev.map((m, i) => (i === assistantIndex ? mutator(m) : m)));
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() || "";
        for (const line of lines) {
          if (!line.trim()) continue;
          let evt: { type: string; [k: string]: unknown };
          try {
            evt = JSON.parse(line);
          } catch {
            continue;
          }
          if (evt.type === "delta") {
            update(m => ({ ...m, content: m.content + (evt.text as string) }));
          } else if (evt.type === "tool_use") {
            update(m => ({ ...m, trace: [...(m.trace || []), { type: "tool_use", id: evt.id as string, name: evt.name as string, input: evt.input }] }));
          } else if (evt.type === "tool_result") {
            update(m => ({ ...m, trace: [...(m.trace || []), { type: "tool_result", id: evt.id as string, name: evt.name as string, summary: evt.summary as string }] }));
          } else if (evt.type === "error") {
            setError(String(evt.message));
          }
        }
      }

      // Final pass: extract follow-ups from the streamed content and strip them from the visible answer
      update(m => {
        const { content, followUps } = extractFollowUps(m.content);
        return { ...m, content, followUps };
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [loading, messages]);

  return (
    <div className="flex h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Sidebar */}
      <aside className="hidden w-72 shrink-0 border-r border-zinc-200 bg-white p-4 overflow-y-auto md:block dark:border-zinc-800 dark:bg-zinc-900">
        <ContextSection items={context} onChange={reloadContext} />
        <div className="my-5 h-px bg-zinc-200 dark:bg-zinc-800" />
        <div className="mb-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Schema</h2>
          <p className="mt-1 text-[11px] text-zinc-400">Demo: creator-marketing</p>
        </div>
        <div className="space-y-3">
          {schema.map(t => (
            <SchemaTableView key={t.name} table={t} />
          ))}
          {schema.length === 0 && (
            <p className="text-xs text-zinc-400">Loading…</p>
          )}
        </div>
      </aside>

      {/* Main column */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="border-b border-zinc-200 bg-white/80 px-6 py-3 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/80">
          <div className="mx-auto flex max-w-3xl items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Logo />
              <div>
                <h1 className="text-sm font-semibold tracking-tight">Analytics Agent</h1>
                <p className="text-[11px] text-zinc-500">Creator marketing · demo dataset</p>
              </div>
            </div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 px-2.5 py-1 text-xs text-zinc-700 transition hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300"
            >
              <span>Dashboard</span>
              {pinCount > 0 && (
                <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-medium text-white">
                  {pinCount}
                </span>
              )}
            </Link>
          </div>
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl px-6 py-8">
            {messages.length === 0 && (
              <div className="space-y-6 py-12">
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight">Ask anything about your creator campaigns.</h2>
                  <p className="mt-2 text-sm text-zinc-500">
                    Demo dataset: 40 creators, 18 advertisers, 73 campaigns, 1089 placements across IG / TikTok / YouTube.
                  </p>
                </div>
                <div className="space-y-2">
                  <p className="text-xs uppercase tracking-wide text-zinc-400">Try</p>
                  <div className="flex flex-col gap-2">
                    {SUGGESTED.map(q => (
                      <button
                        key={q}
                        onClick={() => send(q)}
                        className="rounded-lg border border-zinc-200 bg-white px-4 py-3 text-left text-sm transition hover:-translate-y-px hover:border-indigo-400 hover:bg-indigo-50/40 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/5"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-6">
              {messages.map((m, i) => {
                const isLast = i === messages.length - 1;
                const streaming = isLast && loading && m.role === "assistant";
                const userQuestion = m.role === "assistant" && i > 0 && messages[i - 1].role === "user" ? messages[i - 1].content : "";
                return (
                  <MessageBubble
                    key={i}
                    m={m}
                    streaming={streaming}
                    onFollowUp={send}
                    onPin={async (sql, chartSpec) => {
                      await fetch("/api/dashboard", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ title: userQuestion || m.content.slice(0, 100), sql, chartSpec }),
                      });
                      await reloadPinCount();
                    }}
                  />
                );
              })}
              {loading && messages[messages.length - 1]?.content === "" && (
                <div className="flex items-center gap-2 text-sm text-zinc-500">
                  <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-zinc-400" />
                  thinking…
                </div>
              )}
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
                  {error}
                </div>
              )}
            </div>
          </div>
        </div>

        <footer className="border-t border-zinc-200 bg-white px-6 py-4 dark:border-zinc-800 dark:bg-zinc-900">
          <form
            className="mx-auto flex max-w-3xl gap-2"
            onSubmit={e => {
              e.preventDefault();
              send(input);
            }}
          >
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Ask about creators, campaigns, ROAS…"
              disabled={loading}
              className="flex-1 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm outline-none transition placeholder:text-zinc-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-indigo-500 dark:focus:ring-indigo-500/10"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-40"
            >
              Send
            </button>
          </form>
        </footer>
      </div>
    </div>
  );
}

function ContextSection({ items, onChange }: { items: ContextItem[]; onChange: () => void | Promise<void> }) {
  const [adding, setAdding] = useState(false);
  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Context</h2>
          <p className="mt-0.5 text-[11px] text-zinc-400">Org definitions; agent treats as truth</p>
        </div>
        <button
          onClick={() => setAdding(a => !a)}
          aria-label={adding ? "Cancel" : "Add context"}
          className="rounded-md border border-zinc-200 px-2 py-0.5 text-xs text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          {adding ? "×" : "+"}
        </button>
      </div>

      {adding && (
        <NewContextForm
          onCancel={() => setAdding(false)}
          onSaved={async () => {
            setAdding(false);
            await onChange();
          }}
          existingNames={items.map(i => i.name)}
        />
      )}

      <div className="mt-3 space-y-1.5">
        {items.length === 0 && !adding && (
          <p className="text-xs text-zinc-400">No context yet. Add metric definitions, table notes, common queries…</p>
        )}
        {items.map(it => (
          <ContextItemRow key={it.name} item={it} onChanged={onChange} />
        ))}
      </div>
    </div>
  );
}

function NewContextForm({
  onCancel,
  onSaved,
  existingNames,
}: {
  onCancel: () => void;
  onSaved: () => void | Promise<void>;
  existingNames: string[];
}) {
  const [name, setName] = useState("");
  const [content, setContent] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const nameOk = /^[a-z0-9_-]+$/.test(name) && name.length <= 60;
  const isDuplicate = existingNames.includes(name);

  async function save() {
    setErr(null);
    if (!nameOk) {
      setErr("name must be lowercase letters, digits, '-' or '_'");
      return;
    }
    if (isDuplicate) {
      setErr("name already exists");
      return;
    }
    if (!content.trim()) {
      setErr("content is empty");
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/context", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, content }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "save failed");
      setName("");
      setContent("");
      await onSaved();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-2 space-y-1.5 rounded-md border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-700 dark:bg-zinc-950">
      <input
        value={name}
        onChange={e => setName(e.target.value)}
        placeholder="file name (e.g. metrics)"
        className="w-full rounded border border-zinc-200 bg-white px-2 py-1 text-xs outline-none focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-zinc-500"
      />
      <textarea
        value={content}
        onChange={e => setContent(e.target.value)}
        placeholder="# Revenue means advertiser_cost_usd…"
        rows={8}
        className="w-full resize-y rounded border border-zinc-200 bg-white px-2 py-1.5 text-xs font-mono outline-none focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-zinc-500"
      />
      {err && <p className="text-[11px] text-red-500">{err}</p>}
      <div className="flex items-center gap-1.5">
        <button
          onClick={save}
          disabled={busy}
          className="rounded bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-zinc-700 disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          {busy ? "Saving…" : "Save"}
        </button>
        <button
          onClick={onCancel}
          className="rounded border border-zinc-200 px-2.5 py-1 text-xs text-zinc-600 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

function ContextItemRow({ item, onChanged }: { item: ContextItem; onChanged: () => void | Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(item.content);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const dirty = open && draft !== item.content;

  async function save() {
    setErr(null);
    setBusy(true);
    try {
      const r = await fetch("/api/context", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: item.name, content: draft }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "save failed");
      await onChanged();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm(`Delete ${item.name}.md?`)) return;
    setBusy(true);
    try {
      await fetch("/api/context", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: item.name }),
      });
      await onChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-md border border-zinc-200 dark:border-zinc-800">
      <button
        onClick={() => {
          setOpen(o => !o);
          if (!open) setDraft(item.content);
        }}
        className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-xs"
      >
        <span className="font-mono">{item.name}.md</span>
        <span className="text-zinc-400">{formatSize(item.size)}</span>
      </button>
      {open && (
        <div className="space-y-1.5 border-t border-zinc-200 p-2 dark:border-zinc-800">
          <textarea
            value={draft}
            onChange={e => setDraft(e.target.value)}
            rows={10}
            className="w-full resize-y rounded border border-zinc-200 bg-white px-2 py-1.5 text-xs font-mono outline-none focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-500"
          />
          {err && <p className="text-[11px] text-red-500">{err}</p>}
          <div className="flex items-center justify-between">
            <button
              onClick={save}
              disabled={busy || !dirty}
              className="rounded bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-zinc-700 disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              {busy ? "…" : dirty ? "Save" : "Saved"}
            </button>
            <button
              onClick={remove}
              disabled={busy}
              className="text-xs text-red-500 transition hover:text-red-600 disabled:opacity-40"
            >
              Delete
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function formatSize(n: number): string {
  if (n < 1024) return `${n} B`;
  return `${(n / 1024).toFixed(1)} KB`;
}

function SchemaTableView({ table }: { table: SchemaTable }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-md border border-zinc-200 dark:border-zinc-800">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-xs"
      >
        <span className="font-mono">{table.name}</span>
        <span className="text-zinc-400">{table.row_count.toLocaleString()}</span>
      </button>
      {open && (
        <div className="border-t border-zinc-200 px-2.5 py-1.5 dark:border-zinc-800">
          <ul className="space-y-0.5 text-[11px]">
            {table.columns.map(c => (
              <li key={c.name} className="flex justify-between gap-2">
                <span className="font-mono">{c.name}{c.primary_key ? " *" : ""}</span>
                <span className="text-zinc-400">{c.type.toLowerCase()}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function MessageBubble({
  m,
  streaming,
  onFollowUp,
  onPin,
}: {
  m: Message;
  streaming: boolean;
  onFollowUp: (q: string) => void;
  onPin: (sql: string, chartSpec: unknown) => Promise<void>;
}) {
  if (m.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] rounded-2xl rounded-br-md bg-zinc-900 px-4 py-2.5 text-sm text-white dark:bg-zinc-100 dark:text-zinc-900">
          {m.content}
        </div>
      </div>
    );
  }
  const sql = !streaming ? extractLastSql(m.trace) : null;
  const chartSpec = !streaming ? extractFirstChartSpec(m.content) : null;
  const canPin = sql && chartSpec;
  return (
    <div className="space-y-3">
      <AssistantContent content={m.content} streaming={streaming} />
      {canPin && (
        <div className="pt-0.5">
          <PinButton onPin={() => onPin(sql, chartSpec)} />
        </div>
      )}
      {m.followUps && m.followUps.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {m.followUps.map(q => (
            <button
              key={q}
              onClick={() => onFollowUp(q)}
              className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs text-zinc-700 transition hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-500"
            >
              {q}
            </button>
          ))}
        </div>
      )}
      {m.trace && m.trace.length > 0 && <TraceView trace={m.trace} />}
    </div>
  );
}

function PinButton({ onPin }: { onPin: () => Promise<void> }) {
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const styles =
    state === "saved"
      ? "border-indigo-400 bg-indigo-50 text-indigo-700 dark:border-indigo-500/50 dark:bg-indigo-500/10 dark:text-indigo-300"
      : "border-zinc-200 bg-white text-zinc-600 hover:border-indigo-300 hover:text-indigo-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300";
  return (
    <button
      onClick={async () => {
        if (state !== "idle") return;
        setState("saving");
        try {
          await onPin();
          setState("saved");
          setTimeout(() => setState("idle"), 1800);
        } catch {
          setState("idle");
        }
      }}
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] transition ${styles}`}
    >
      {state === "saved" ? "Pinned ✓" : state === "saving" ? "Pinning…" : "📌 Pin to dashboard"}
    </button>
  );
}

function extractLastSql(trace?: Trace[]): string | null {
  if (!trace) return null;
  for (let i = trace.length - 1; i >= 0; i--) {
    const t = trace[i];
    if (t.type === "tool_use" && t.name === "run_sql") {
      const input = t.input as Record<string, unknown> | undefined;
      const q = input && typeof input.query === "string" ? input.query : null;
      if (q) return q;
    }
  }
  return null;
}

function extractFirstChartSpec(content: string): object | null {
  const blocks = Array.from(content.matchAll(/```(vega-lite|vegalite|json)\s*\n([\s\S]*?)```/gi));
  for (const block of blocks) {
    const lang = block[1].toLowerCase();
    const text = block[2].trim();
    try {
      const obj = JSON.parse(text);
      if (lang === "vega-lite" || lang === "vegalite") return obj;
      if (obj && typeof obj === "object" && ("mark" in obj || "layer" in obj) && ("encoding" in obj || "data" in obj)) {
        return obj;
      }
    } catch {
      // skip
    }
  }
  return null;
}

function AssistantContent({ content, streaming }: { content: string; streaming: boolean }) {
  return (
    <div className="prose prose-sm dark:prose-invert max-w-none prose-p:my-2 prose-ul:my-2 prose-table:text-xs">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h2({ children }) {
            return (
              <h2 className="mt-5 mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400">
                {children}
              </h2>
            );
          },
          p({ children }) {
            const first = Array.isArray(children) ? children[0] : children;
            if (typeof first === "string") {
              const card = matchInsightPrefix(first);
              if (card) {
                const rest = Array.isArray(children)
                  ? [card.rest, ...children.slice(1)]
                  : card.rest;
                return <InsightCard kind={card.kind}>{rest}</InsightCard>;
              }
            }
            return <p>{children}</p>;
          },
          code({ className, children, ...props }: { className?: string; children?: React.ReactNode }) {
            const lang = /language-(\w[\w-]*)/.exec(className || "")?.[1];
            const text = String(children ?? "").replace(/\n$/, "");
            if (lang === "follow-ups") return null;
            const couldBeChart = lang === "vega-lite" || lang === "vegalite" || lang === "json";
            if (couldBeChart && streaming) {
              return <ChartPlaceholder />;
            }
            const isChart =
              lang === "vega-lite" || lang === "vegalite" || (lang === "json" && looksLikeVegaSpec(text));
            if (isChart) {
              return <ChartBlock text={text} />;
            }
            return (
              <code className={className} {...props}>
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

type InsightKind = "observation" | "anomaly" | "recommendation";

function matchInsightPrefix(text: string): { kind: InsightKind; rest: string } | null {
  if (text.startsWith("\u{1F4A1} ")) return { kind: "observation", rest: text.slice(3) };
  if (text.startsWith("⚠️ ")) return { kind: "anomaly", rest: text.slice(3) };
  if (text.startsWith("→ ")) return { kind: "recommendation", rest: text.slice(2) };
  return null;
}

function InsightCard({ kind, children }: { kind: InsightKind; children: React.ReactNode }) {
  const styles: Record<InsightKind, { bar: string; bg: string; label: string; icon: string }> = {
    observation: {
      bar: "bg-indigo-500",
      bg: "bg-indigo-50/60 dark:bg-indigo-500/5",
      label: "text-indigo-700 dark:text-indigo-300",
      icon: "\u{1F4A1}",
    },
    anomaly: {
      bar: "bg-amber-500",
      bg: "bg-amber-50/60 dark:bg-amber-500/5",
      label: "text-amber-700 dark:text-amber-300",
      icon: "⚠️",
    },
    recommendation: {
      bar: "bg-emerald-500",
      bg: "bg-emerald-50/60 dark:bg-emerald-500/5",
      label: "text-emerald-700 dark:text-emerald-300",
      icon: "→",
    },
  };
  const s = styles[kind];
  return (
    <div className={`not-prose my-2 flex gap-3 overflow-hidden rounded-lg ${s.bg} pl-3 pr-3 py-2.5`}>
      <div className={`-ml-3 w-1 shrink-0 rounded-r-full ${s.bar}`} />
      <div className="flex items-start gap-2.5">
        <span aria-hidden className="mt-0.5 text-base leading-none">
          {s.icon}
        </span>
        <p className="text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">{children}</p>
      </div>
    </div>
  );
}

function ChartPlaceholder() {
  return (
    <div className="not-prose my-3 flex h-48 items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-zinc-50 text-xs text-zinc-400 dark:border-zinc-700 dark:bg-zinc-900">
      <span className="inline-flex items-center gap-2">
        <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-zinc-400" />
        chart rendering…
      </span>
    </div>
  );
}

const ChartBlock = memo(function ChartBlock({ text }: { text: string }) {
  const spec = useMemo(() => {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }, [text]);
  if (!spec) {
    return <pre className="text-xs text-red-500">Invalid chart spec</pre>;
  }
  return (
    <div className="not-prose my-3 rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
      <VegaChart spec={spec} />
    </div>
  );
});

function TraceView({ trace }: { trace: Trace[] }) {
  const [open, setOpen] = useState(false);
  const sql = trace.filter(t => t.type === "tool_use" && t.name === "run_sql").length;
  const probes = trace.filter(t => t.type === "tool_use" && t.name !== "run_sql").length;
  return (
    <details
      open={open}
      onToggle={e => setOpen((e.target as HTMLDetailsElement).open)}
      className="rounded-lg border border-zinc-200 bg-zinc-50 text-xs dark:border-zinc-800 dark:bg-zinc-900"
    >
      <summary className="cursor-pointer px-3 py-2 text-zinc-500 select-none">
        Agent ran {sql} SQL queries · {probes} schema probes
      </summary>
      <div className="space-y-2 border-t border-zinc-200 px-3 py-2 dark:border-zinc-800">
        {trace.map((t, i) => {
          if (t.type === "tool_use") {
            const input = t.input as Record<string, unknown> | undefined;
            const query = input && typeof input.query === "string" ? input.query : null;
            const tableName = input && typeof input.name === "string" ? input.name : null;
            return (
              <div key={i}>
                <div className="text-zinc-500">→ {t.name}{tableName ? `(${tableName})` : ""}</div>
                {query && (
                  <pre className="mt-1 overflow-x-auto rounded bg-zinc-100 px-2 py-1.5 font-mono text-[11px] text-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">{query}</pre>
                )}
              </div>
            );
          }
          return (
            <div key={i} className="text-zinc-400">← {t.summary || "ok"}</div>
          );
        })}
      </div>
    </details>
  );
}

function looksLikeVegaSpec(text: string): boolean {
  try {
    const obj = JSON.parse(text);
    if (!obj || typeof obj !== "object") return false;
    const hasMark = "mark" in obj || "layer" in obj || "hconcat" in obj || "vconcat" in obj || "facet" in obj || "spec" in obj;
    const hasEncodingOrData = "encoding" in obj || "data" in obj;
    return hasMark && hasEncodingOrData;
  } catch {
    return false;
  }
}

function extractFollowUps(content: string): { content: string; followUps: string[] } {
  const regex = /```follow-ups\s*\n([\s\S]*?)```/i;
  const m = content.match(regex);
  if (!m) return { content, followUps: [] };
  let parsed: string[] = [];
  try {
    const data = JSON.parse(m[1]);
    if (Array.isArray(data)) parsed = data.filter(x => typeof x === "string");
  } catch {
    // tolerant: try line-based parse "- foo"
    parsed = m[1]
      .split("\n")
      .map(l => l.replace(/^\s*[-*]\s*/, "").trim())
      .filter(Boolean);
  }
  return { content: content.replace(regex, "").trim(), followUps: parsed.slice(0, 5) };
}
