const apiOrigin = process.env.ENCORE_API_URL ?? "http://127.0.0.1:4000";

export async function checkApi() {
  try {
    const response = await fetch(new URL("/health", apiOrigin), {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });

    if (!response.ok) return false;

    const body = await response.json();
    return body?.status === "ok" && body?.service === "sammie-api";
  } catch {
    return false;
  }
}
