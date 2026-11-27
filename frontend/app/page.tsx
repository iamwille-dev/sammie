import { checkApi } from "../lib/health";

export const dynamic = "force-dynamic";

export default async function Home() {
  const available = await checkApi();

  return (
    <main>
      <h1>Sammie</h1>
      <p className="intro">A Next.js app backed by Encore.go.</p>
      <section aria-labelledby="api-title">
        <div>
          <h2 id="api-title">Go API</h2>
          <a href="/api/health">View health response <span aria-hidden="true">↗</span></a>
        </div>
        <p className={available ? "status online" : "status offline"}>
          <span aria-hidden="true" />
          {available ? "Operational" : "Unavailable"}
        </p>
      </section>
    </main>
  );
}
