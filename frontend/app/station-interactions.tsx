"use client";

import Image from "next/image";
import { useRef, useState, type PointerEvent, type ReactNode } from "react";

export function ArtworkMotion({ children }: { children: ReactNode }) {
  function move(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const { currentTarget, clientX, clientY } = event;
    const bounds = currentTarget.getBoundingClientRect();

    currentTarget.style.setProperty("--pan-x", `${((clientX - bounds.left) / bounds.width - 0.5) * 20}px`);
    currentTarget.style.setProperty("--pan-y", `${((clientY - bounds.top) / bounds.height - 0.5) * 16}px`);
  }

  return (
    <div
      className="artwork-motion"
      onPointerMove={move}
      onPointerLeave={({ currentTarget }) => {
        currentTarget.style.removeProperty("--pan-x");
        currentTarget.style.removeProperty("--pan-y");
      }}
    >
      <div className="artwork-pan">{children}</div>
      <span className="viewfinder" aria-hidden="true" />
    </div>
  );
}

export function FieldLog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [playing, setPlaying] = useState(false);
  const [take, setTake] = useState(0);

  function open() {
    dialog.current?.showModal();
    setPlaying(true);
  }

  return (
    <>
      <button ref={opener} className="button button-text" type="button" onClick={open}>
        <span className="play-icon" aria-hidden="true" /> Watch field log
      </button>
      <dialog
        ref={dialog}
        className="field-log"
        aria-labelledby="field-log-title"
        onClose={() => {
          setPlaying(false);
          opener.current?.focus();
        }}
      >
        <div className="log-header">
          <h2 id="field-log-title">Sammie’s field log</h2>
          <form method="dialog">
            <button className="round-button" type="submit" aria-label="Close field log">
              <span className="close-icon" aria-hidden="true" />
            </button>
          </form>
        </div>
        {playing && (
          <figure className="log-film" key={take} aria-label="Sammie arrives on the salt flat and sets up a radio for the night watch.">
            <div className="log-shot log-arrival">
              <Image src="/field-station/sammie-arrival.webp" alt="" width={1536} height={1024} unoptimized />
              <span>DAY SHIFT</span>
            </div>
            <div className="log-shot log-night">
              <Image src="/field-station/sammie-night-watch.webp" alt="" width={1536} height={1024} unoptimized />
              <span>NIGHT WATCH</span>
            </div>
          </figure>
        )}
        <div className="log-footer">
          <button className="button button-text replay" type="button" onClick={() => setTake((current) => current + 1)}>
            Replay field log
          </button>
        </div>
      </dialog>
    </>
  );
}

type Signal = { state: "ready" | "sending" | "error" } | { state: "received"; milliseconds: number };

const waveform = [8, 12, 20, 12, 8, 16, 29, 38, 23, 10, 18, 31, 22, 14, 8, 16, 9];

export function SignalConsole({ available }: { available: boolean }) {
  const [signal, setSignal] = useState<Signal>({ state: "ready" });

  async function send() {
    setSignal({ state: "sending" });
    const started = performance.now();

    try {
      const response = await fetch("/api/health", {
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      const result = await response.json();

      if (!response.ok || result.status !== "ok" || result.service !== "sammie-api") {
        setSignal({ state: "error" });
        return;
      }

      setSignal({ state: "received", milliseconds: Math.round(performance.now() - started) });
    } catch {
      setSignal({ state: "error" });
    }
  }

  let message = available ? "API online" : "API unavailable";

  if (signal.state === "sending") message = "Sending signal…";
  if (signal.state === "received") message = `Signal received · ${signal.milliseconds} ms`;
  if (signal.state === "error") message = "No reply. Try sending again.";

  return (
    <div className="signal-console" data-state={signal.state}>
      <div className="signal-readout">
        <div className="waveform" aria-hidden="true">
          {waveform.map((height, index) => (
            <span key={index} style={{ height, animationDelay: `${index * 35}ms` }} />
          ))}
        </div>
        <p role="status">{message}</p>
      </div>
      <button className="button signal-button" type="button" onClick={send} disabled={signal.state === "sending"}>
        {signal.state === "sending" ? "Sending…" : "Ping API"}
        <span className="arrow external" aria-hidden="true" />
      </button>
    </div>
  );
}

const notes = [
  {
    label: "Frontend",
    title: "The flight deck",
    text: "Next.js renders the page, handles the animations, and passes each signal test to the backend.",
    detail: "NEXT.JS",
  },
  {
    label: "Backend",
    title: "The radio",
    text: "Encore Go runs the backend. When a signal reaches its health endpoint, it sends a status response back through Next.js.",
    detail: "ENCORE GO",
  },
  {
    label: "Deployment",
    title: "Mission control",
    text: "Coolify builds and deploys both services when a new commit lands on the GitHub main branch.",
    detail: "COOLIFY",
  },
] as const;

export function FieldNotes() {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  function goTo(index: number) {
    const next = (index + notes.length) % notes.length;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (track.current) {
      track.current.scrollTo({ left: next * track.current.clientWidth, behavior: reduced ? "instant" : "smooth" });
    }
  }

  return (
    <div className="notes-carousel">
      <div className="notes-tabs" aria-label="Choose a field note">
        {notes.map((note, index) => (
          <button
            key={note.label}
            type="button"
            aria-pressed={active === index}
            aria-controls="notes-track"
            onClick={() => goTo(index)}
          >
            {note.label}
          </button>
        ))}
      </div>
      <div
        ref={track}
        id="notes-track"
        className="notes-track"
        onScroll={({ currentTarget }) => {
          setActive(Math.min(notes.length - 1, Math.round(currentTarget.scrollLeft / currentTarget.clientWidth)));
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

          event.preventDefault();
          goTo(active + (event.key === "ArrowRight" ? 1 : -1));
        }}
        role="region"
        aria-label="Field note slides"
        tabIndex={0}
      >
        {notes.map((note, index) => (
          <article className="note" key={note.label} aria-hidden={active !== index}>
            <div>
              <h3>{note.title}</h3>
              <p>{note.text}</p>
            </div>
            <span className="note-tech">{note.detail}</span>
          </article>
        ))}
      </div>
      <div className="notes-footer">
        <p aria-live="polite" aria-atomic="true">Note {active + 1} of {notes.length}</p>
        <div className="notes-arrows">
          <button className="round-button" type="button" aria-label="Previous field note" onClick={() => goTo(active - 1)}>
            <span className="arrow left" aria-hidden="true" />
          </button>
          <button className="round-button" type="button" aria-label="Next field note" onClick={() => goTo(active + 1)}>
            <span className="arrow" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
