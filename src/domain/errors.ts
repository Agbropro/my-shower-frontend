/** ApiError: a normalized view of a backend failure. All fields are
 *  exact — no mutation, no side effects. The UI renders these directly.
 *
 *  `detail` is always a non-empty array of human-readable lines, derived
 *  from the backend's error body. The backend sends either:
 *    - a plain string  → 1 line
 *    - pydantic array  ({"loc": [...], "msg": "..."}) → 1 line per item
 *    - malformed       → defensive single line
 */

/** Discriminated: the UI branches on this to pick role=alert vs role=status. */
export type ErrorKind = "definitive" | "ambiguous" | "network";

export interface ApiErrorView {
  kind: ErrorKind;
  status: number | null; // null = network failure (no status)
  title: string;          // short heading, e.g. "Payment rejected"
  lines: string[];        // one or more readable detail lines
  raw: unknown;           // the original error body (preserved for debug)
}

/** Map an HTTP status to its error kind.
 *  - 409 (Conflict), 422 (Unprocessable) → definitive: the server said no,
 *    retry with the same key will get the same answer. Discard the key.
 *  - 400 (Bad Request) → definitive: the body is malformed, never retry.
 *  - 404, 401, 403 → definitive: resource/permission, never retry.
 *  - 500, 502, 503, 504 → ambiguous: server fault, retry may succeed.
 *    Keep the key so a retry is idempotent.
 *  - network failure (no status) → ambiguous: unknown if the request
 *    reached the server. Keep the key.
 */
export function classifyStatus(status: number | null): ErrorKind {
  if (status === null) return "network";
  if (status >= 500) return "ambiguous";
  if (status === 400 || status === 401 || status === 403 || status === 404 || status === 409 || status === 422) {
    return "definitive";
  }
  // 408 timeout, 429 too many requests, 405, 410, etc.
  return "definitive";
}

/** Normalize a raw error `detail` field into readable lines.
 *  - string → [string]
 *  - array of {loc, msg} objects → ["<loc.path>: <msg>" per item]
 *  - array of strings → as-is
 *  - anything else → [String(value)]
 */
export function normalizeDetail(detail: unknown): string[] {
  if (typeof detail === "string") {
    const trimmed = detail.trim();
    return trimmed.length > 0 ? [trimmed] : ["(empty)"];
  }
  if (Array.isArray(detail)) {
    const lines: string[] = [];
    for (const item of detail) {
      if (typeof item === "string") {
        lines.push(item);
      } else if (item !== null && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        const loc = Array.isArray(obj.loc) ? (obj.loc as unknown[]).join(".") : "";
        const msg = typeof obj.msg === "string" ? obj.msg : String(obj.msg ?? "");
        if (loc.length > 0 && msg.length > 0) lines.push(`${loc}: ${msg}`);
        else if (loc.length > 0) lines.push(loc);
        else if (msg.length > 0) lines.push(msg);
      }
    }
    return lines.length > 0 ? lines : ["(empty)"];
  }
  const s = String(detail ?? "");
  return s.trim().length > 0 ? [s.trim()] : ["(unknown error)"];
}

/** Build an ApiErrorView from a fetch Response or a network failure. */
export function fromResponse(
  res: Response,
  body: unknown
): ApiErrorView {
  const kind = classifyStatus(res.status);
  const title = statusToTitle(res.status);
  let lines: string[];
  if (body !== null && typeof body === "object") {
    lines = normalizeDetail((body as Record<string, unknown>).detail ?? body);
  } else {
    lines = normalizeDetail(body);
  }
  return { kind, status: res.status, title, lines, raw: body };
}

/** Build an ApiErrorView for a network failure (no response). */
export function fromNetworkError(message: string): ApiErrorView {
  return {
    kind: "network",
    status: null,
    title: "Connection failed",
    lines: [message],
    raw: null,
  };
}

/** Map an HTTP status to a short, human-readable title. */
function statusToTitle(status: number): string {
  switch (status) {
    case 400: return "Request rejected";
    case 401: return "Not authenticated";
    case 403: return "Forbidden";
    case 404: return "Not found";
    case 409: return "Conflict";
    case 422: return "Validation error";
    case 429: return "Too many requests";
    case 500: return "Server error";
    case 502: return "Bad gateway";
    case 503: return "Service unavailable";
    case 504: return "Gateway timeout";
    default:
      if (status >= 500) return "Server error";
      if (status >= 400) return "Request error";
      return "Unexpected response";
  }
}