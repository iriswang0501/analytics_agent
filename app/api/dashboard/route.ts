import { listPinsWithFreshData, addPin, deletePin } from "@/lib/dashboard";

export const runtime = "nodejs";

export async function GET() {
  const pins = await listPinsWithFreshData();
  return Response.json({ pins });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as
    | { title?: unknown; sql?: unknown; chartSpec?: unknown }
    | null;
  if (
    !body
    || typeof body.title !== "string"
    || typeof body.sql !== "string"
    || body.chartSpec === undefined
  ) {
    return Response.json({ error: "expected { title, sql, chartSpec }" }, { status: 400 });
  }
  try {
    const pin = await addPin({ title: body.title, sql: body.sql, chartSpec: body.chartSpec });
    return Response.json({ pin });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const body = (await req.json().catch(() => null)) as { id?: unknown } | null;
  if (!body || typeof body.id !== "string") {
    return Response.json({ error: "expected { id }" }, { status: 400 });
  }
  await deletePin(body.id);
  return Response.json({ ok: true });
}
