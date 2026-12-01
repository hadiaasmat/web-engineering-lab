import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export interface Feedback {
  id: number;
  name: string;
  message: string;
}

const file = path.join(process.cwd(), "data", "feedback.json");

export async function getFeedback(): Promise<Feedback[]> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as Feedback[];
  } catch {
    return [];
  }
}

// Writes are queued one after another, so two requests can't overwrite each other.
let writeQueue: Promise<unknown> = Promise.resolve();

export function addFeedback(name: string, message: string): Promise<Feedback> {
  const job = writeQueue.then(async () => {
    const all = await getFeedback();
    const highest = all.reduce((max, item) => Math.max(max, item.id), 0);
    const item: Feedback = { id: Math.max(Date.now(), highest + 1), name, message };
    all.push(item);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(all, null, 2));
    return item;
  });
  writeQueue = job.catch(() => undefined);
  return job;
}