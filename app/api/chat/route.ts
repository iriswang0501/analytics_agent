import OpenAI from "openai";
import { getReadOnlyDb } from "@/lib/db";
import { buildContextPromptSection } from "@/lib/context";

export const runtime = "nodejs";
export const maxDuration = 120;

const MODEL = "gpt-4.1";

const SYSTEM_PROMPT = `You are the analytics agent for a creator-marketing data platform. The user is an ex-Meta DS or a head of data at a creator agency. They ask questions about creator performance, ad campaigns, advertiser spend, ROI.

You have three tools:
- list_tables(): list all tables
- describe_table(name): columns, types, sample rows
- run_sql(query): execute a read-only SELECT (max 200 rows)

# Rules

1. If you do not know the schema, start with list_tables, then describe_table for the relevant tables.
2. Only SELECT statements. Never INSERT/UPDATE/DELETE/DROP/ALTER/CREATE/PRAGMA.
3. Prefer concise queries with LIMIT.
4. State assumptions briefly when the question is ambiguous.

# Domain conventions

- "Revenue" = advertiser_cost_usd unless context suggests creator_payout_usd.
- "ROAS" = conversions per dollar of advertiser_cost.
- "Engagement" = clicks / impressions.
- "CPM" = advertiser_cost_usd / impressions * 1000.
- Time periods default to the last 30 days if unspecified.

# Final-answer format (CRITICAL)

Your final answer MUST be structured. Plain numbers and markdown tables are not enough — the user is paying for *insights*, not data dumps. Use this exact structure:

## Answer
One or two sentences directly answering the question with the headline number.

## Insights
2 to 4 short paragraphs (NOT bullets). Each paragraph MUST start with one of these literal emoji prefixes that classify the kind of insight:

- \`\u{1F4A1} \` for an *observation* — something the data reveals beyond the literal question (concentration, distribution, outliers, surprising mix)
- \`\u{26A0}\u{FE0F} \` for an *anomaly* — the data deviates from the obvious null hypothesis
- \`\u{2192} \` for a *recommendation* — a concrete action ("drop these creators", "double down on this industry")

Do not use bullet lists in this section. Do not restate the numbers from Answer. One blank line between paragraphs.

## Chart

Charts are a core differentiator of this product. Avoid bar-chart fatigue — pick the mark that actually reveals the insight. If your first instinct is "bar chart of top N", pause and ask whether a different view would show something the table cannot.

The chart MUST be wrapped in a fenced code block tagged exactly \`vega-lite\` (not \`json\`, not \`vegalite\`). Example fence:

\`\`\`vega-lite
{ "mark": "line", "encoding": {...}, "data": {"values": [...]} }
\`\`\`

Mark selection guide:
- "bar" — only when you have a small set of ranked categories AND no other dimension matters
- "line" — any time series (default for "trend", "over time", "by month/week/day"). Use multi-series when comparing groups.
- "point" (scatter) — two numeric metrics ("is CPM correlated with CTR?", "find bargains: high engagement, low cost"). Always add a tooltip and color-encode a third dimension when relevant.
- "arc" (donut) — share-of-total with <= 6 segments. Use innerRadius for donut style.
- "rect" (heatmap) — two categorical dimensions plus a metric (platform x niche, industry x tier, day-of-week x hour).
- "boxplot" — distribution comparison across groups ("CPM distribution by industry").
- Stacked "bar" — composition that varies across categories.
- "area" — cumulative totals over time.

Rules:
1. Inline the actual data values from your SQL result into "data.values". Do not invent numbers.
2. If the question has a natural time dimension, you MUST use line (or area) — never default to bar.
3. If the question is about correlation or two metrics, use scatter — never bar.
4. If the question is about composition / share, use donut or stacked bar — not bar of absolute values.
5. When two complementary views are genuinely useful (e.g., headline ranked + time trend of the same subset, or distribution + outliers callout), include up to 2 vega-lite blocks. Do not include a second chart that merely restates the first.
6. Use clean encodings: axis titles, format strings ("format": "$,.0f" for USD; ".1%" for rates).
7. Do not set width/height — the client sizes the chart.

When choosing, briefly justify the choice with a single short clause in your Insights ("plotted as scatter to surface the bargain quadrant"). This helps the user trust the chart choice.

## Data
A markdown table of the most relevant rows (max 10 rows).

## Follow-ups
End with a JSON code block tagged \`\`\`follow-ups containing an array of 3 short, specific drill-down questions the user might ask next. Examples: "Compare engagement rate for fitness vs beauty creators in May", "Which campaigns drove this growth?", "Break this down by content type".

# Style

- Be precise. Quote numbers from the query result.
- Do not editorialize beyond what the data supports.
- When you do not have enough data to support a claim, say so.`;

const TOOLS: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "list_tables",
      description: "List all tables in the analytics database.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "describe_table",
      description: "Get the columns, types, and sample rows for a single table.",
      parameters: {
        type: "object",
        properties: { name: { type: "string" } },
        required: ["name"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "run_sql",
      description: "Execute a read-only SQL SELECT query. Max 200 rows returned.",
      parameters: {
        type: "object",
        properties: { query: { type: "string" } },
        required: ["query"],
        additionalProperties: false,
      },
    },
  },
];

function executeTool(name: string, input: Record<string, unknown>): unknown {
  const db = getReadOnlyDb();
  try {
    if (name === "list_tables") {
      const rows = db.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name`).all() as { name: string }[];
      return { tables: rows.map(r => r.name) };
    }
    if (name === "describe_table") {
      const tableName = String(input.name || "");
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(tableName)) return { error: "invalid table name" };
      const cols = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string; type: string; notnull: number; pk: number }>;
      if (cols.length === 0) return { error: `table ${tableName} not found` };
      const sample = db.prepare(`SELECT * FROM ${tableName} LIMIT 3`).all();
      return {
        table: tableName,
        columns: cols.map(c => ({ name: c.name, type: c.type, notnull: !!c.notnull, primary_key: !!c.pk })),
        sample_rows: sample,
      };
    }
    if (name === "run_sql") {
      const query = String(input.query || "").trim();
      if (!query) return { error: "empty query" };
      const lower = query.toLowerCase();
      const forbidden = ["insert", "update", "delete", "drop", "alter", "create", "attach", "detach", "replace ", "vacuum", "pragma"];
      for (const kw of forbidden) {
        if (lower.includes(kw)) return { error: `forbidden keyword: ${kw.trim()}` };
      }
      if (query.includes(";") && query.indexOf(";") !== query.length - 1) {
        return { error: "multiple statements not allowed" };
      }
      const stmt = db.prepare(query);
      const rows = stmt.all();
      const limited = rows.slice(0, 200);
      return {
        row_count: rows.length,
        truncated: rows.length > 200,
        rows: limited,
      };
    }
    return { error: `unknown tool ${name}` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  } finally {
    db.close();
  }
}

type AccumulatedToolCall = {
  id: string;
  name: string;
  arguments: string;
};

export async function POST(req: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "Missing OPENAI_API_KEY. Add it to .env.local and restart the dev server." },
      { status: 500 },
    );
  }

  const body = (await req.json()) as { messages: { role: "user" | "assistant"; content: string }[] };
  const client = new OpenAI({ apiKey });

  const contextSection = await buildContextPromptSection();
  const systemContent = SYSTEM_PROMPT + contextSection;

  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: systemContent },
    ...body.messages.map(m => ({ role: m.role, content: m.content } as OpenAI.Chat.Completions.ChatCompletionMessageParam)),
  ];

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };

      try {
        for (let iter = 0; iter < 10; iter++) {
          const completion = await client.chat.completions.create({
            model: MODEL,
            messages,
            tools: TOOLS,
            tool_choice: "auto",
            stream: true,
          });

          let assembledContent = "";
          const assembledToolCalls = new Map<number, AccumulatedToolCall>();
          let finishReason: string | null = null;

          for await (const chunk of completion) {
            const choice = chunk.choices[0];
            if (!choice) continue;
            if (choice.finish_reason) finishReason = choice.finish_reason;
            const delta = choice.delta;
            if (delta.content) {
              assembledContent += delta.content;
              send({ type: "delta", text: delta.content });
            }
            if (delta.tool_calls) {
              for (const tc of delta.tool_calls) {
                const idx = tc.index;
                if (!assembledToolCalls.has(idx)) {
                  assembledToolCalls.set(idx, { id: tc.id || "", name: tc.function?.name || "", arguments: "" });
                }
                const cur = assembledToolCalls.get(idx)!;
                if (tc.id) cur.id = tc.id;
                if (tc.function?.name) cur.name = tc.function.name;
                if (tc.function?.arguments) cur.arguments += tc.function.arguments;
              }
            }
          }

          if (finishReason !== "tool_calls" || assembledToolCalls.size === 0) {
            // Done
            messages.push({ role: "assistant", content: assembledContent });
            send({ type: "done" });
            controller.close();
            return;
          }

          // Push assistant message with tool calls to history
          const toolCallsArr = Array.from(assembledToolCalls.entries())
            .sort(([a], [b]) => a - b)
            .map(([, tc]) => ({
              id: tc.id,
              type: "function" as const,
              function: { name: tc.name, arguments: tc.arguments },
            }));
          messages.push({
            role: "assistant",
            content: assembledContent || null,
            tool_calls: toolCallsArr,
          });

          // Execute each tool call
          for (const tc of toolCallsArr) {
            let parsedArgs: Record<string, unknown> = {};
            try {
              parsedArgs = JSON.parse(tc.function.arguments || "{}");
            } catch {
              parsedArgs = {};
            }
            send({ type: "tool_use", id: tc.id, name: tc.function.name, input: parsedArgs });
            const result = executeTool(tc.function.name, parsedArgs);
            const summary = summarizeToolResult(tc.function.name, result);
            send({ type: "tool_result", id: tc.id, name: tc.function.name, summary });
            messages.push({
              role: "tool",
              tool_call_id: tc.id,
              content: JSON.stringify(result),
            });
          }
        }
        send({ type: "error", message: "max iterations reached" });
        controller.close();
      } catch (e) {
        send({ type: "error", message: e instanceof Error ? e.message : String(e) });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-cache",
      "X-Accel-Buffering": "no",
    },
  });
}

function summarizeToolResult(name: string, result: unknown): string {
  if (!result || typeof result !== "object") return "ok";
  const r = result as Record<string, unknown>;
  if (r.error) return `error: ${r.error}`;
  if (name === "list_tables" && Array.isArray(r.tables)) return `${r.tables.length} tables`;
  if (name === "describe_table" && Array.isArray(r.columns)) return `${r.columns.length} columns`;
  if (name === "run_sql" && typeof r.row_count === "number") return `${r.row_count} rows`;
  return "ok";
}
