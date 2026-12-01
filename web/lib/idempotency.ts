import type { Feedback } from "@/lib/feedback";

interface Entry {
  fingerprint: string;
  result: Promise<Feedback>;
}

// Kept on globalThis so the dev server's hot reloads don't wipe the store.
const holder = globalThis as unknown as { __idempotencyStore?: Map<string, Entry> };
const store: Map<string, Entry> = (holder.__idempotencyStore ??= new Map());

export function fingerprint(name: string, message: string): string {
  return JSON.stringify({ name, message });
}

export type Outcome =
  | { status: "created"; item: Feedback }
  | { status: "replayed"; item: Feedback }
  | { status: "conflict" };

export async function runOnce(
  key: string,
  print: string,
  create: () => Promise<Feedback>,
): Promise<Outcome> {
  const existing = store.get(key);
  if (existing) {
    if (existing.fingerprint !== print) return { status: "conflict" };
    return { status: "replayed", item: await existing.result };
  }

  const result = create();
  store.set(key, { fingerprint: print, result });
  try {
    return { status: "created", item: await result };
  } catch (error) {
    store.delete(key); // creation failed, so the key stays usable
    throw error;
  }
}