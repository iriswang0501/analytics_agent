import fs from "node:fs/promises";
import path from "node:path";
import { getReadOnlyDb } from "./db";

const DASHBOARD_DIR = path.join(process.cwd(), "dashboard");
const PINS_FILE = path.join(DASHBOARD_DIR, "pins.json");
const MAX_PINS = 50;

export type Pin = {
  id: string;
  title: string;
  sql: string;
  chartSpec: unknown;
  pinnedAt: string;
};

export type PinWithData = Pin & {
  rows?: unknown[];
  row_count?: number;
  error?: string;
};

async function ensure() {
  await fs.mkdir(DASHBOARD_DIR, { recursive: true });
  try {
    await fs.access(PINS_FILE);
  } catch {
    await fs.writeFile(PINS_FILE, "[]", "utf8");
  }
}

async function readAll(): Promise<Pin[]> {
  await ensure();
  const raw = await fs.readFile(PINS_FILE, "utf8");
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter(isPin);
  } catch {
    return [];
  }
}

function isPin(x: unknown): x is Pin {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return typeof o.id === "string"
    && typeof o.title === "string"
    && typeof o.sql === "string"
    && typeof o.pinnedAt === "string"
    && o.chartSpec !== undefined;
}

async function writeAll(pins: Pin[]) {
  await ensure();
  await fs.writeFile(PINS_FILE, JSON.stringify(pins, null, 2), "utf8");
}

export async function listPins(): Promise<Pin[]> {
  const pins = await readAll();
  return pins.sort((a, b) => b.pinnedAt.localeCompare(a.pinnedAt));
}

export async function addPin(input: { title: string; sql: string; chartSpec: unknown }): Promise<Pin> {
  const pins = await readAll();
  if (pins.length >= MAX_PINS) throw new Error(`dashboard full (max ${MAX_PINS} pins)`);
  const pin: Pin = {
    id: `pin_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    title: input.title.slice(0, 200),
    sql: input.sql,
    chartSpec: input.chartSpec,
    pinnedAt: new Date().toISOString(),
  };
  pins.push(pin);
  await writeAll(pins);
  return pin;
}

export async function deletePin(id: string): Promise<void> {
  const pins = await readAll();
  const next = pins.filter(p => p.id !== id);
  if (next.length !== pins.length) await writeAll(next);
}

const FORBIDDEN = ["insert", "update", "delete", "drop", "alter", "create", "attach", "detach", "replace ", "vacuum", "pragma"];

function runSqlSafe(query: string): { rows: unknown[]; row_count: number; truncated: boolean } | { error: string } {
  const q = query.trim();
  if (!q) return { error: "empty query" };
  const lower = q.toLowerCase();
  for (const kw of FORBIDDEN) {
    if (lower.includes(kw)) return { error: `forbidden keyword: ${kw.trim()}` };
  }
  if (q.includes(";") && q.indexOf(";") !== q.length - 1) return { error: "multiple statements not allowed" };
  const db = getReadOnlyDb();
  try {
    const rows = db.prepare(q).all();
    return { rows: rows.slice(0, 500), row_count: rows.length, truncated: rows.length > 500 };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  } finally {
    db.close();
  }
}

export async function listPinsWithFreshData(): Promise<PinWithData[]> {
  const pins = await listPins();
  return pins.map(p => {
    const result = runSqlSafe(p.sql);
    if ("error" in result) {
      return { ...p, error: result.error };
    }
    return { ...p, rows: result.rows, row_count: result.row_count };
  });
}
