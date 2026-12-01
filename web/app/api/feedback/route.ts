import { revalidatePath } from "next/cache";
import { addFeedback, getFeedback, type Feedback } from "@/lib/feedback";
import { fingerprint, runOnce } from "@/lib/idempotency";


const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const MAX_NAME = 80;
const MAX_MESSAGE = 1000;
const KEY_PATTERN = /^[\x21-\x7E]{1,100}$/; // 1-100 visible ASCII characters

function errorResponse(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}

function publicItem(item: Feedback): Feedback {
  return { id: item.id, name: item.name, message: item.message };
}

// "12" -> 12; "-1", "1.5", "abc", "" -> null
function parseWhole(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : null;
}

export async function GET(request: Request): Promise<Response> {
  try {
    const params = new URL(request.url).searchParams;

    const limitText = params.get("limit");
    const limit = limitText === null ? DEFAULT_LIMIT : parseWhole(limitText);
    if (limit === null || limit < 1 || limit > MAX_LIMIT) {
      return errorResponse(400, "INVALID_QUERY", `limit must be a whole number from 1 to ${MAX_LIMIT}.`);
    }

    if (params.has("after") && params.has("offset")) {
      return errorResponse(400, "INVALID_QUERY", "Use either after or offset, not both.");
    }

    const all = await getFeedback();

    // Cursor mode: items with an ID greater than `after`, oldest first.
    if (params.has("after")) {
      const after = parseWhole(params.get("after") ?? "");
      if (after === null || after < 1) {
        return errorResponse(400, "INVALID_QUERY", "after must be a positive whole number (a feedback ID).");
      }
      const remaining = all.filter((item) => item.id > after).sort((a, b) => a.id - b.id);
      const data = remaining.slice(0, limit).map(publicItem);
      const hasMore = remaining.length > limit;
      return Response.json({
        data,
        page: { limit, hasMore, nextCursor: hasMore ? data[data.length - 1].id : null },
      });
    }

    // Offset mode: newest first.
    const offsetText = params.get("offset");
    const offset = offsetText === null ? 0 : parseWhole(offsetText);
    if (offset === null) {
      return errorResponse(400, "INVALID_QUERY", "offset must be a whole number of 0 or more.");
    }
    const newestFirst = [...all].sort((a, b) => b.id - a.id);
    const data = newestFirst.slice(offset, offset + limit).map(publicItem);
    return Response.json({
      data,
      page: { limit, offset, hasMore: offset + limit < newestFirst.length },
    });
  } catch (error) {
    console.error("GET /api/feedback failed:", error);
    return errorResponse(500, "INTERNAL_ERROR", "Something went wrong on the server.");
  }
}

function validate(body: unknown): { name: string; message: string } | string {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return "Body must be a JSON object with name and message.";
  }
  const { name, message } = body as Record<string, unknown>;
  if (typeof name !== "string" || name.trim() === "") return "Name is required.";
  if (name.trim().length > MAX_NAME) return `Name must be ${MAX_NAME} characters or fewer.`;
  if (typeof message !== "string" || message.trim() === "") return "Message is required.";
  if (message.trim().length > MAX_MESSAGE) return `Message must be ${MAX_MESSAGE} characters or fewer.`;
  return { name: name.trim(), message: message.trim() };
}

export async function POST(request: Request): Promise<Response> {
  try {
    const key = request.headers.get("Idempotency-Key");
    if (key === null) {
      return errorResponse(400, "MISSING_IDEMPOTENCY_KEY", "The Idempotency-Key header is required.");
    }
    if (!KEY_PATTERN.test(key)) {
      return errorResponse(400, "INVALID_IDEMPOTENCY_KEY", "Idempotency-Key must be 1-100 visible ASCII characters.");
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse(400, "INVALID_JSON", "Request body is not valid JSON.");
    }

    const input = validate(body);
    if (typeof input === "string") {
      return errorResponse(422, "VALIDATION_ERROR", input);
    }

    const outcome = await runOnce(key, fingerprint(input.name, input.message), () =>
      addFeedback(input.name, input.message),
    );

    if (outcome.status === "conflict") {
      return errorResponse(409, "IDEMPOTENCY_CONFLICT", "This Idempotency-Key was already used with a different request.");
    }
    if (outcome.status === "replayed") {
      return Response.json(publicItem(outcome.item), {
        status: 201,
        headers: { "Idempotency-Replayed": "true" },
      });
    }

    revalidatePath("/feedback"); // keep the Lab 7 page fresh in production
    return Response.json(publicItem(outcome.item), { status: 201 });
  } catch (error) {
    console.error("POST /api/feedback failed:", error);
    return errorResponse(500, "INTERNAL_ERROR", "Something went wrong on the server.");
  }
}