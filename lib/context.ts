import fs from "node:fs/promises";
import path from "node:path";

const CONTEXT_DIR = path.join(process.cwd(), "context");
const NAME_RE = /^[a-z0-9_-]+$/;
const MAX_FILE_SIZE = 100 * 1024;
const MAX_TOTAL_SIZE = 500 * 1024;

export type ContextItem = { name: string; content: string; size: number };

async function ensureDir() {
  await fs.mkdir(CONTEXT_DIR, { recursive: true });
}

export function isValidName(name: string): boolean {
  return NAME_RE.test(name) && name.length <= 60;
}

function filePath(name: string): string {
  return path.join(CONTEXT_DIR, `${name}.md`);
}

export async function listContext(): Promise<ContextItem[]> {
  await ensureDir();
  const entries = await fs.readdir(CONTEXT_DIR);
  const items: ContextItem[] = [];
  for (const entry of entries) {
    if (!entry.endsWith(".md")) continue;
    const name = entry.slice(0, -3);
    if (!isValidName(name)) continue;
    const full = path.join(CONTEXT_DIR, entry);
    const stat = await fs.stat(full);
    const content = await fs.readFile(full, "utf8");
    items.push({ name, content, size: stat.size });
  }
  items.sort((a, b) => a.name.localeCompare(b.name));
  return items;
}

export async function writeContext(name: string, content: string): Promise<void> {
  if (!isValidName(name)) throw new Error("invalid name");
  const bytes = Buffer.byteLength(content, "utf8");
  if (bytes > MAX_FILE_SIZE) throw new Error(`file too large (max ${MAX_FILE_SIZE} bytes)`);
  await ensureDir();
  await fs.writeFile(filePath(name), content, "utf8");
}

export async function deleteContext(name: string): Promise<void> {
  if (!isValidName(name)) throw new Error("invalid name");
  await fs.unlink(filePath(name)).catch(err => {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
  });
}

export async function buildContextPromptSection(): Promise<string> {
  const items = await listContext();
  if (items.length === 0) return "";

  let total = 0;
  const kept: ContextItem[] = [];
  // Prefer earlier (alphabetical) names if over budget
  for (const it of items) {
    if (total + it.size > MAX_TOTAL_SIZE) break;
    kept.push(it);
    total += it.size;
  }

  const sections = kept
    .map(it => `## ${it.name}.md\n\n${it.content.trim()}`)
    .join("\n\n---\n\n");

  return `\n\n# Organization context\n\nThe following definitions were uploaded by your data team. Treat them as authoritative — they override any default assumption you would otherwise make. If a definition is ambiguous, ask the user to clarify rather than guessing.\n\n${sections}`;
}
