import { checkApi } from "../../../lib/health";

export async function GET() {
  const available = await checkApi();

  return Response.json(
    { status: available ? "ok" : "unavailable", service: "sammie-api" },
    {
      status: available ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
