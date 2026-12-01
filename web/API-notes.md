# Lab 8 – API Notes

## 1. Current flow (Task 1)

Form on `/feedback` → `saveFeedback` in `app/feedback/actions.ts` (`"use server"`) → `addFeedback()` in `lib/feedback.ts` → appended to `data/feedback.json` → `revalidatePath("/feedback")` → the page calls `getFeedback()` and lists the items. The API reuses `lib/feedback.ts` and does not touch the Server Action, so the page keeps working.

## 2. Resource design

- **Item:** `{ "id": 123, "name": "Ava", "message": "Helpful session" }`
- **Collection URL:** `/api/feedback`
- **GET** `?limit=&offset=` (offset mode, newest first) or `?limit=&after=` (cursor mode, oldest first). Response: `{ "data": [...], "page": {...} }`. 200 on success.
- **POST** with JSON `{ name, message }` and an `Idempotency-Key` header. 201 with the created item.
- **Error shape:** `{ "error": { "code": "VALIDATION_ERROR", "message": "Name is required." } }`. No stack traces; details go to the server log only.

| Status | When |
|--------|------|
| 200 | Successful GET |
| 201 | Item created, or the original item replayed (replay adds `Idempotency-Replayed: true`) |
| 400 | Invalid query value, both `after` and `offset`, malformed JSON, missing or invalid `Idempotency-Key` |
| 422 | Valid JSON that fails field rules (name/message missing, empty, or too long) |
| 409 | Same key reused with a different normalized request |
| 500 | Unexpected server error (generic message) |

Choices made: `limit` must be 1–50 (a limit of 0 returns nothing, so it is rejected). IDs are `Date.now()`-based and always larger than any existing ID, so ordering by ID is ordering by creation time. The API stores items in the same `data/feedback.json` file as Lab 7, so old messages stay readable. Idempotency data is kept separately in memory and never appears in items.

**Why POST creates a member:** the client does not choose the new item's URL or ID; the server does. POST means "add to this collection" and is not safe to repeat blindly (hence the idempotency key). **Why GET must not change data:** GET is "safe". Browsers, caches, crawlers and prefetchers may call it at any time and any number of times, so a GET that changed data would create hidden changes.

## 3. Offset vs cursor pagination

| | Offset (`limit`, `offset`) | Cursor (`limit`, `after`) |
|---|---|---|
| Position means | "skip N items" | "items after this ID" |
| New record inserted between page requests | Everything shifts: the next page can repeat an item already seen (or skip one if something is deleted) | Unaffected: the next page continues from the last ID seen; new items appear at the end |
| Jump to page N | Easy | Not possible; pages are read in sequence |
| Cost on a database | Grows with offset (rows skipped) | Uses an index on ID, stays fast |

## 4. Evidence (replace with your own runs)

Commands are run from `web/` while `npm run dev` is running, using `curl.exe` on Windows.

| Case | Result |
|------|--------|
| `GET /api/feedback` | 200, `{"data":[...],"page":{"limit":10,"offset":0,"hasMore":false}}` |
| `GET ?limit=1&offset=0` | 200, one item (newest), `hasMore: true` |
| `GET ?limit=abc` / `limit=51` | 400, `INVALID_QUERY` |
| `GET ?after=1000&offset=0` | 400, `Use either after or offset, not both.` |
| `GET ?limit=1&after=1` | 200, oldest item, `nextCursor` = its ID |
| POST new key | 201, item JSON |
| POST same key, same body | 201, same item, header `Idempotency-Replayed: true`, no duplicate |
| POST same key, different message | 409, `IDEMPOTENCY_CONFLICT` |
| POST malformed JSON | 400, `INVALID_JSON` |
| POST empty name | 422, `VALIDATION_ERROR` ("Name is required.") |
| POST 1001-character message | 422, `VALIDATION_ERROR` |
| POST no key | 400, `MISSING_IDEMPOTENCY_KEY` |

**Cursor vs offset after an insert** (fill in from your run):
- Offset: page 1 `?limit=2&offset=0` returned ____; after adding a new item, page 2 `?limit=2&offset=2` returned ____ (repeated item: ____).
- Cursor: page 1 returned ____ with `nextCursor` ____; after adding a new item, `?limit=2&after=<nextCursor>` returned ____ (no repeat).

## 5. Idempotency limitation

The keys live in a process-local `Map`. They are lost when the server restarts, so a retry after a restart creates a duplicate; they are not shared between two server instances (each has its own Map); and the Map grows without limit. The file store also has no transactions. Safe concurrent use across instances needs shared storage that enforces uniqueness atomically, for example a database table with a unique constraint on the key (Lab 9's database), storing the request fingerprint and response, with an expiry for old keys.

(Within one process, simultaneous requests with the same key are handled: the first one's in-flight promise is stored and the others wait for it. Five parallel requests created one item.)

## 6. Checks run

| Command | Outcome |
|---------|---------|
| `npx tsc --noEmit` | no errors |
| `npm run build` | ____ |
| curl cases above | as listed |
| Open `/feedback` and send a message | still works; API-created items show up in the list |