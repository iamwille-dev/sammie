"use client";

import { useEffect, useRef } from "react";
import { climbEnd, duckEnd, measureChoreography, peekEnd, walkEnd } from "../lib/hero-choreography";

const waveLength = 1400;
const blinkLength = 220;

export function HeroArtwork() {
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const artwork = stage.current;
    const layer = artwork?.parentElement;
    const hero = artwork?.closest<HTMLElement>(".hero");
    const scene = artwork?.closest<HTMLElement>(".hero-scene");
    const title = scene?.querySelector<HTMLElement>(".hero-wordmark");
    if (!artwork || !layer || !hero || !scene || !title) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let mounted = true;
    let fontReady = false;
    let onScreen = false;
    let introduced = false;
    let nearCharacter = false;
    let frame = 0;
    let entrance = 0;
    let choreography: Animation | null = null;
    let phaseTimers: number[] = [];
    let waveEnd = 0;
    let nextBlink = 0;
    let blinkEnd = 0;
    let resetGaze = 0;

    function canMove() {
      return onScreen && !reduced.matches && !document.hidden;
    }

    function neutral() {
      if (!artwork) return;

      cancelAnimationFrame(frame);
      frame = 0;
      artwork.style.removeProperty("--look-x");
      artwork.style.removeProperty("--look-y");
      artwork.style.removeProperty("--lean");
    }

    function scheduleBlink(delay = 3100 + Math.random() * 2300) {
      clearTimeout(nextBlink);
      nextBlink = window.setTimeout(() => {
        if (!canMove() || !artwork) return;

        artwork.dataset.blinking = "true";
        clearTimeout(blinkEnd);
        blinkEnd = window.setTimeout(() => delete artwork.dataset.blinking, blinkLength);
        scheduleBlink();
      }, delay);
    }

    function wave() {
      if (!canMove() || !artwork || choreography || artwork.dataset.waving) return;

      artwork.dataset.waving = "true";
      waveEnd = window.setTimeout(() => delete artwork.dataset.waving, waveLength);
      scheduleBlink(520);
    }

    function stopChoreography() {
      choreography?.cancel();
      choreography = null;
      phaseTimers.forEach((timer) => window.clearTimeout(timer));
      phaseTimers = [];
      if (artwork) delete artwork.dataset.phase;
    }

    function placeCharacter() {
      if (!artwork || !title || !fontReady) return;

      const path = measureChoreography(artwork, title);
      if (path) {
        layer?.style.setProperty("--letter-ledge", `${path.ledge}px`);
        const firstPose = path.frames[0].transform;
        artwork.style.transform = canMove() && !introduced && typeof firstPose === "string" ? firstPose : path.rest;
      }
    }

    function climb() {
      if (!canMove() || !artwork || !title) return;

      const path = measureChoreography(artwork, title);
      if (!path) return;

      introduced = true;
      layer?.style.setProperty("--letter-ledge", `${path.ledge}px`);
      artwork.style.transform = path.rest;
      artwork.dataset.phase = "climb";

      const motion = artwork.animate(path.frames, { duration: peekEnd });
      choreography = motion;
      phaseTimers = [
        window.setTimeout(() => { artwork.dataset.phase = "walk"; }, climbEnd),
        window.setTimeout(() => { artwork.dataset.phase = "duck"; }, walkEnd),
        window.setTimeout(() => { artwork.dataset.phase = "peek"; }, duckEnd),
      ];

      void motion.finished.then(() => {
        if (choreography !== motion) return;

        stopChoreography();
        wave();
      }, () => {});
    }

    function updateMotion() {
      if (!artwork) return;

      if (!canMove()) {
        clearTimeout(entrance);
        stopChoreography();
        clearTimeout(waveEnd);
        clearTimeout(nextBlink);
        clearTimeout(blinkEnd);
        clearTimeout(resetGaze);
        delete artwork.dataset.waving;
        delete artwork.dataset.blinking;
        nearCharacter = false;
        neutral();
        placeCharacter();
        return;
      }

      scheduleBlink();
      if (!introduced && fontReady) {
        clearTimeout(entrance);
        placeCharacter();
        entrance = window.setTimeout(climb, 240);
      }
    }

    function aim(x: number, y: number) {
      if (!artwork) return;

      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const limit = (value: number) => Math.max(-1, Math.min(1, value));
        artwork.style.setProperty("--look-x", `${limit(x) * 15}px`);
        artwork.style.setProperty("--look-y", `${limit(y) * 8}px`);
        artwork.style.setProperty("--lean", `${limit(x) * 2.2}deg`);
      });
    }

    function follow(event: PointerEvent) {
      if (!artwork || !canMove() || event.pointerType === "touch") return;

      const area = artwork.getBoundingClientRect();
      const x = (event.clientX - area.left) / area.width;
      const y = (event.clientY - area.top) / area.height;
      const inside = x > 0.14 && x < 0.91 && y > 0.12 && y < 0.92;

      if (inside && !nearCharacter) wave();
      nearCharacter = inside;
      aim((x - 0.48) * 2.1, (y - 0.38) * 2.2);
    }

    function leave() {
      nearCharacter = false;
      neutral();
    }

    function tap(event: PointerEvent) {
      if (!artwork || !canMove() || event.pointerType !== "touch") return;
      if (event.target instanceof Element && event.target.closest("button, a")) return;

      const area = artwork.getBoundingClientRect();
      const x = (event.clientX - area.left) / area.width;
      const y = (event.clientY - area.top) / area.height;
      if (x < 0.14 || x > 0.91 || y < 0.12 || y > 0.92) return;

      aim((x - 0.48) * 2.1, (y - 0.38) * 2.2);
      wave();
      clearTimeout(resetGaze);
      resetGaze = window.setTimeout(neutral, waveLength);
    }

    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      updateMotion();
    });
    const resize = new ResizeObserver(() => {
      if (choreography) stopChoreography();
      placeCharacter();
    });

    observer.observe(scene);
    resize.observe(scene);
    resize.observe(title);
    void document.fonts.ready.then(() => {
      if (!mounted) return;

      fontReady = true;
      placeCharacter();
      updateMotion();
    });
    hero.addEventListener("pointermove", follow, { passive: true });
    hero.addEventListener("pointerleave", leave);
    hero.addEventListener("pointerdown", tap, { passive: true });
    document.addEventListener("visibilitychange", updateMotion);
    reduced.addEventListener("change", updateMotion);

    return () => {
      mounted = false;
      observer.disconnect();
      resize.disconnect();
      onScreen = false;
      updateMotion();
      hero.removeEventListener("pointermove", follow);
      hero.removeEventListener("pointerleave", leave);
      hero.removeEventListener("pointerdown", tap);
      document.removeEventListener("visibilitychange", updateMotion);
      reduced.removeEventListener("change", updateMotion);
    };
  }, []);

  return (
    <div className="sammie-background" ref={stage} aria-hidden="true">
      <svg viewBox="0 0 620 620" className="sammie-drawing" focusable="false">
        <g stroke="#3b2a40" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
          <g className="sammie-step-left">
            <path d="m220 368 55 4-10 62-27 53-35-12 17-58-12-33Z" fill="#c65640" />
            <path d="m224 400 30 4-8 31-18 40-21-6 14-52Z" fill="#f39356" />
            <circle cx="239" cy="427" r="13" fill="#eec18f" />
            <path d="m235 426 8 3" fill="none" strokeWidth="2" />
            <path d="M200 471c12-5 30 0 41 9l-2 25c-2 10-9 17-15 19-22 5-50 12-73 2-11-5-14-16-4-26 10-11 26-11 42-18Z" fill="#f8d5a1" />
            <path d="M148 512c22 10 63 3 89-5l-2 18c-27 12-68 17-88 6-7-3-8-13 1-19Z" fill="#60424d" />
            <path d="m184 495 21 2m-32 5 22 3m-24 27 1 7m18-9 1 6" fill="none" strokeWidth="2.2" />
          </g>
          <g className="sammie-step-right">
            <path d="m348 373 52-7 17 48 3 63-36 9-14-50-27-43Z" fill="#bb5646" />
            <path d="m382 397 24 4 10 30 1 45-21 5-11-58-12-19Z" fill="#f08b53" />
            <circle cx="396" cy="424" r="13" fill="#eec18f" />
            <path d="m393 422 6 5" fill="none" strokeWidth="2" />
            <path d="M385 479c12-10 27-11 37-2l8 18c12 0 29 8 35 19 4 10-4 16-16 19-17 4-45 2-63-4-7-2-11-9-9-16Z" fill="#f7d4a0" />
            <path d="M379 516c25 10 59 11 87 2l-2 15c-27 10-67 7-85-3-3-3-3-10 0-14Z" fill="#60424d" />
            <path d="m401 493 17-2m-10 11 17-2m-20 35-1 7m20-5v7" fill="none" strokeWidth="2.2" />
          </g>

          <g className="sammie-chassis">
            <g transform="translate(189 283)">
              <g className="sammie-low-arm">
                <path d="M0-14c-27 3-48 18-59 40-9 18-7 34 0 52l23-9c-6-15-4-28 3-38 8-12 20-20 39-22Z" fill="#705463" />
                <path d="M-39 5c7 1 12 5 15 10M-48 16c7 0 12 3 16 8m-23 3c7 0 12 3 16 7m-21 6c6-2 12-1 17 3m-18 10c7-2 13-2 18 1" fill="none" strokeWidth="2.8" />
                <path d="M-61 65c8-9 24-12 32-5 5 5 1 16 4 23l6 11c2 5-3 9-6 8l-10-9 1 17c0 6-7 8-10 1l-7-16-4 14c-2 7-9 3-9-2l1-15-8 7c-5 4-9-2-5-7l8-11Z" fill="#e1774b" />
                <path d="m-58 75 16-5M-59 90l-3 4m25-9 3 8" fill="none" stroke="#fbb671" strokeWidth="2.5" />
              </g>
            </g>

            <g transform="translate(425 279)">
              <g className="sammie-shoulder">
                <path d="M-6-14c25-2 43 3 73-13l13 20c-19 18-51 25-78 19Z" fill="#6e5263" />
                <path d="M11-13c4 6 4 15 2 23m10-24c4 7 5 15 3 23m11-24c5 7 7 14 6 20m8-25c5 6 8 13 8 18" fill="none" strokeWidth="2.6" />
                <g transform="translate(69 -15)">
                  <g className="sammie-elbow">
                    <circle r="15" fill="#e6a66f" />
                    <path d="M-10 4c-6-21 4-50 16-62l23 12C20-34 16-15 15 0 12 11-5 16-10 4Z" fill="#78596a" />
                    <path d="M-8-13c7-2 14 0 22 3m-20-17c8-2 15 0 23 4m-18-19c6 0 15 2 21 7" fill="none" strokeWidth="2.6" />
                    <g transform="translate(17 -53)">
                      <g className="sammie-wrist">
                        <path d="M-10 12c-14-9-21-18-22-31-1-7 5-9 9-5l12 13-4-30c-1-8 7-10 10-3l8 21 4-32c1-8 11-7 11 1l-1 32 11-26c3-7 11-3 9 4l-7 30 11-13c6-6 12 0 8 6l-11 18c-9 16-15 22-31 26-7 1-11-2-17-11Z" fill="#f48650" />
                        <path d="M-11-9c7-8 28-12 38-5 5 4-4 17-10 22-9 7-20 4-26-2-5-5-6-10-2-15Z" fill="#f9c18b" strokeWidth="3" />
                        <path d="M-2 4c5 4 14 4 18-1m-2-22 3-6m9 12 4-6m-28 3 2-8" fill="none" strokeWidth="2.2" />
                      </g>
                    </g>
                  </g>
                </g>
              </g>
            </g>

            <g transform="translate(215 159)">
              <g className="sammie-antenna">
                <path d="M-5 5c2-28 0-46-5-67l11-3c5 20 8 45 6 69Z" fill="#d5915b" />
                <path d="M-10-64c-8-2-11-10-7-16 5-9 20-6 23 2 4 10-8 17-16 14Z" fill="#f8c771" />
                <path d="m-9-79 5-3" stroke="#fff0bd" strokeWidth="2" />
              </g>
            </g>
            <path d="M295 151c-2-13 0-27 8-34 10-8 36-7 48 0 8 4 11 15 12 26Z" fill="#efb173" />
            <path d="M305 123c-9-3-13-10-9-15 8-9 40-12 54-6 9 4 12 11 5 16-13 6-38 8-50 5Z" fill="#fbd49a" />
            <path d="M371 150c1-16 5-29 9-42M380 109c14-4 34-3 51 4l-18 16-31-9" fill="#f8c788" />

            <path d="M181 171c45-25 159-43 207-24 28 10 41 29 48 54l23 112c8 41-8 74-46 86-52 18-150 20-209 7-45-10-65-34-64-72l10-103c4-31 11-49 31-60Z" fill="#f18a51" />
            <path d="M388 148c28 9 41 29 48 53l23 112c8 40-8 69-38 83-20 7-51 12-78 13 26-8 51-18 60-31 11-16 13-39 11-71l-13-112c-3-21-8-36-13-47Z" fill="#d06245" stroke="none" />
            <path d="M179 183c43-21 144-37 200-24 24 6 36 17 41 39l16 111c4 30-3 52-19 66-33 26-161 30-223 13-32-9-43-25-42-50l11-106c2-19 7-40 16-49Z" fill="none" stroke="#ffbe7c" strokeWidth="3" />
            <path d="M187 194c33-18 139-27 188-15 20 5 24 17 28 38l6 54c2 17-10 30-29 35-37 10-155 12-189 1-16-5-23-19-22-36l4-47c1-15 4-25 14-30Z" fill="#ffe0ac" />
            <path d="M195 204c42-16 132-23 177-12 13 3 18 14 20 26l5 48c1 15-5 25-22 30-36 10-143 11-175 1-13-4-20-13-20-26l4-44c1-12 3-19 11-23Z" fill="#43334f" strokeWidth="3.8" />
            <path d="M195 225c15-9 34-12 54-14m82-10c20 0 33 3 43 9m-167 75c23 7 62 7 84 6" fill="none" stroke="#866787" strokeWidth="2" />
            <path d="M207 217c20-8 52-13 82-14" fill="none" stroke="#c79ab0" strokeWidth="2" opacity=".65" />

            <g className="sammie-gaze" stroke="none">
              <g transform="translate(241 247)">
                <g className="sammie-eye">
                  <path d="M-16-3c1-10 8-15 17-15 10 0 17 8 16 19-1 10-7 16-17 16-10 0-17-8-16-20Z" fill="#a5ebc6" />
                  <circle cx="6" cy="-5" r="4" fill="#e6f9d6" />
                </g>
              </g>
              <g transform="translate(334 240)">
                <g className="sammie-eye">
                  <path d="M-15-3c1-10 8-15 17-14 10 0 15 8 15 19-1 10-7 17-17 16-9-1-16-9-15-21Z" fill="#a5ebc6" />
                  <circle cx="6" cy="-5" r="4" fill="#e6f9d6" />
                </g>
              </g>
            </g>
            <path d="M275 268c5 6 16 8 23 1" fill="none" stroke="#a5ebc6" strokeWidth="3" />

            <path d="M205 353c-1-15 9-25 22-26 14-1 25 8 25 22 0 14-10 24-24 25-14 0-22-8-23-21Z" fill="#f9d19b" strokeWidth="3" />
            <path d="M211 352c1-11 8-18 17-18 10 0 17 7 17 16m-17-2 8-7" fill="none" strokeWidth="2" />
            <circle cx="227" cy="350" r="3" fill="#3b2a40" stroke="none" />
            <path d="M281 333c10 1 35 0 44-3m-42 13c9 0 30-1 40-3m-38 14c9-1 25-1 35-4" fill="none" stroke="#693c44" strokeWidth="4.6" />
            <path d="M362 334c5-7 15-7 20 0 4 6-1 15-8 17-9 2-16-9-12-17Z" fill="#fdd186" strokeWidth="3" />
            <path d="m369 335 5-2m-200-46 3 4m216 33 4 1m-203 46 11 5m152 13 14-2" fill="none" stroke="#fcba79" strokeWidth="2.1" />
            <circle cx="176" cy="319" r="4.2" fill="#d96643" strokeWidth="2" />
            <circle cx="419" cy="273" r="4.2" fill="#e8ad73" strokeWidth="2" />
            <circle cx="405" cy="364" r="4.2" fill="#e8ad73" strokeWidth="2" />
            <circle cx="196" cy="383" r="4.2" fill="#f4bd7d" strokeWidth="2" />
          </g>
        </g>
      </svg>
    </div>
  );
}
