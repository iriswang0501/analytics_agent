<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Project: analytics-agent

An AI data analyst for creator marketing. OpenAI GPT-4.1 + function calling + SQLite (demo) → natural-language question → SQL → answer.

## Code map

- `app/page.tsx` — client-side chat UI. Suggested questions, message bubbles, collapsible SQL trace per assistant message.
- `app/api/chat/route.ts` — `POST` route handler. Maintains an OpenAI function-calling loop (up to 10 iterations) with three tools: `list_tables`, `describe_table`, `run_sql`. System prompt encodes creator-marketing conventions.
- `lib/db.ts` — `better-sqlite3` connection helpers. `getReadOnlyDb()` is used inside the tool handlers.
- `lib/seed.ts` — schema + synthetic data generator. Deterministic (seeded RNG) so re-runs reproduce the same dataset.

## Conventions worth knowing before editing

- **Tool safety**: `run_sql` rejects keywords like `insert`, `update`, `delete`, `drop`, `alter`, `create`, `pragma`, etc., and refuses multi-statement payloads. Anything that needs to write should not go through this tool.
- **Model**: `gpt-4.1`. Bump to `gpt-5` for harder queries; the function-calling loop semantics are identical.
- **System prompt**: it carries the domain knowledge (CPM formula, ROAS interpretation, default 30-day window). To repurpose the agent for a different vertical, replace just that string — the tools and UI are domain-agnostic.
- **DB lifecycle**: each tool call opens its own read-only `better-sqlite3` connection and closes it in `finally`. Don't hold connections across requests.
- **Seed determinism**: the RNG seed in `lib/seed.ts` is fixed. Change the seed if you want a fresh shuffle; the schema-changing path is `DROP TABLE` + `CREATE TABLE`, so re-running is destructive.

## Where the domain knowledge lives

Everything specific to "creator marketing" is in two places:

1. `SYSTEM_PROMPT` in `app/api/chat/route.ts` — defines what "revenue", "ROAS", "engagement", "CPM" mean here.
2. Schema in `lib/seed.ts` — tables, fields, value distributions.

Decoupling these from infrastructure is intentional: when we BYO-database for a real customer, the agent code does not change; only the system prompt + (optionally) the schema introspection adapts.

## Future seams (not built yet)

- Streaming: swap `client.chat.completions.create(...)` for `client.chat.completions.create({ ..., stream: true })` and pipe tokens to the client over SSE or a `ReadableStream`.
- BYO connection string: factor `getReadOnlyDb()` behind an interface so it can return either SQLite, `pg`, or `@databricks/sql` etc.
- Chart rendering: the chat UI currently renders the answer as markdown text. Adding a fourth tool `make_chart(spec)` that returns Vega-Lite JSON, plus a chart component, is the cleanest path.
