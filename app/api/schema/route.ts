import { getReadOnlyDb } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const db = getReadOnlyDb();
  try {
    const tables = db.prepare(
      `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name`,
    ).all() as { name: string }[];

    const result = tables.map(({ name }) => {
      const cols = db.prepare(`PRAGMA table_info(${name})`).all() as Array<{ name: string; type: string; pk: number; notnull: number }>;
      const count = db.prepare(`SELECT COUNT(*) AS n FROM ${name}`).get() as { n: number };
      return {
        name,
        row_count: count.n,
        columns: cols.map(c => ({ name: c.name, type: c.type, primary_key: !!c.pk })),
      };
    });

    return Response.json({ tables: result });
  } finally {
    db.close();
  }
}
