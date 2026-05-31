import { listContext, writeContext, deleteContext, isValidName } from "@/lib/context";

export const runtime = "nodejs";

export async function GET() {
  const items = await listContext();
  return Response.json({ items });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { name?: unknown; content?: unknown } | null;
  if (!body || typeof body.name !== "string" || typeof body.content !== "string") {
    return Response.json({ error: "expected { name, content }" }, { status: 400 });
  }
  if (!isValidName(body.name)) {
    return Response.json({ error: "name must match ^[a-z0-9_-]+$ and be <= 60 chars" }, { status: 400 });
  }
  try {
    await writeContext(body.name, body.content);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const body = (await req.json().catch(() => null)) as { name?: unknown } | null;
  if (!body || typeof body.name !== "string") {
    return Response.json({ error: "expected { name }" }, { status: 400 });
  }
  if (!isValidName(body.name)) {
    return Response.json({ error: "invalid name" }, { status: 400 });
  }
  await deleteContext(body.name);
  return Response.json({ ok: true });
}
