/**
 * Tiny JSON fetch helper for calling our internal `/api/*` route handlers.
 *
 * All Phase-3 route handlers accept JSON body and return JSON. They handle
 * authentication via Supabase cookies (middleware refreshes the session), so
 * the browser does not need to attach an Authorization header.
 */
export async function api<T>(
  path: string,
  body?: unknown,
  init?: { method?: string; signal?: AbortSignal },
): Promise<T> {
  const method = init?.method ?? (body === undefined ? "GET" : "POST");
  const res = await fetch(path, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: init?.signal,
    credentials: "same-origin",
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // non-JSON response
  }
  if (!res.ok) {
    const message =
      (json && typeof json === "object" && "error" in json && typeof (json as { error: unknown }).error === "string"
        ? (json as { error: string }).error
        : null) ?? text ?? `${path} failed (${res.status})`;
    throw new Error(message);
  }
  return json as T;
}
