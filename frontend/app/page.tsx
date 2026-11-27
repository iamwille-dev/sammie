import Image from "next/image";
import { checkApi } from "../lib/health";
import { ArtworkMotion, FieldLog, FieldNotes, SignalConsole } from "./station-interactions";

export const dynamic = "force-dynamic";

const repository = "https://github.com/iamwille-dev/sammie";

export default async function Home() {
  const available = await checkApi();

  return (
    <>
      <header className="site-header shell" id="top">
        <a className="wordmark" href="#top" aria-label="Sammie home">
          <span className="station-mark" aria-hidden="true" />
          sammie.
        </a>
        <nav aria-label="Main navigation">
          <a href="#station">The station</a>
          <a href="#field-notes">Field notes</a>
        </nav>
        <a className="source-link" href={repository}>
          Source code <span className="arrow external" aria-hidden="true" />
        </a>
      </header>

      <main>
        <section className="hero shell" aria-labelledby="home-title">
          <div className="hero-copy">
            <h1 id="home-title">
              Hello,
              <br />
              <span>Earth.</span>
            </h1>
            <p>
              Meet Sammie, a little field station for a real Next.js app and its Encore Go backend.
            </p>
            <div className="hero-actions">
              <a className="button button-primary" href="#station">
                Send a signal <span className="arrow down" aria-hidden="true" />
              </a>
              <FieldLog />
            </div>
          </div>

          <figure className="hero-figure">
            <ArtworkMotion>
              <Image
                src="/field-station/sammie-arrival.webp"
                alt="An orange field-station robot waves from a lavender salt flat."
                width={1536}
                height={1024}
                preload
                unoptimized
              />
            </ArtworkMotion>
            <figcaption>
              <span className="telemetry"><span aria-hidden="true" /> FIELD STATION / SAMMIE</span>
              <span>DAY SHIFT</span>
            </figcaption>
          </figure>
        </section>

        <section className="station" id="station" aria-labelledby="station-title">
          <div className="shell station-grid">
            <div className="station-copy reveal">
              <h2 id="station-title">Can you<br />hear me?</h2>
              <p>
                Send a live request from this page to the Go backend and see what comes back.
              </p>
              <SignalConsole available={available} />
            </div>
            <figure className="night-figure reveal">
              <Image
                src="/field-station/sammie-night-watch.webp"
                alt="Sammie operates a radio beneath a green aurora at night."
                width={1536}
                height={1024}
                unoptimized
              />
              <figcaption>NIGHT WATCH</figcaption>
            </figure>
          </div>
        </section>

        <section className="field-notes shell" id="field-notes" aria-labelledby="field-notes-title">
          <div className="notes-intro reveal">
            <h2 id="field-notes-title">Field notes.</h2>
            <p>Take a look inside the station.</p>
          </div>
          <FieldNotes />
        </section>
      </main>

      <footer className="site-footer">
        <div className="shell footer-inner">
          <a className="wordmark" href="#top" aria-label="Sammie home">
            <span className="station-mark" aria-hidden="true" />
            sammie.
          </a>
          <div>
            <a href="/api/health">API health <span className="arrow external" aria-hidden="true" /></a>
            <a href={repository}>GitHub <span className="arrow external" aria-hidden="true" /></a>
          </div>
        </div>
      </footer>
    </>
  );
}
