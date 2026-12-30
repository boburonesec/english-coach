const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const REQUEST_TIMEOUT_MS = 15_000;

/** Throws an Error whose message can be shown to the learner. The secret never goes in the URL. */
export async function sendRequest(
  method: "GET" | "PUT",
  path: string,
  secret: string,
  requestBody: object | null,
  unreachableMessage: string,
): Promise<unknown> {
  let response: Response;
  let body: unknown;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
      body: requestBody && JSON.stringify(requestBody),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    body = await response.json();
  } catch {
    throw new Error(unreachableMessage);
  }

  if (!response.ok) {
    const message = (body as { message?: unknown } | null)?.message;
    throw new Error(typeof message === "string" ? message : unreachableMessage);
  }
  return body;
}
