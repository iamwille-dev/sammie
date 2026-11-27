"use client";

import { useEffect, useRef } from "react";
import { climbEnd, dotStep, duckEnd, measureChoreography, peekEnd, walkEnd } from "../lib/hero-choreography";
import clips from "../lib/sammie-sprites.json";

const sheet = "/field-station/sammie-character-sheet.svg";
const waveLength = clips.wave.duration;
const idle = clips.idle.frames[0];
type Clip = keyof typeof clips;
type Joint = keyof typeof idle.pose;
const blinkLength = 220;

export function HeroArtwork() {
  const stage = useRef<HTMLDivElement>(null);
  const rig = useRef<SVGGElement>(null);

  useEffect(() => {
    const artwork = stage.current;
    const drawing = rig.current;
    const layer = artwork?.parentElement;
    const hero = artwork?.closest<HTMLElement>(".hero");
    const scene = artwork?.closest<HTMLElement>(".hero-scene");
    const title = scene?.querySelector<HTMLElement>(".hero-wordmark");
    if (!artwork || !layer || !hero || !scene || !title || !drawing) return;

    const joints = Array.from(drawing.querySelectorAll<SVGGElement>("[data-joint]"), (node) => ({
      node,
      name: node.dataset.joint as Joint,
    }));

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let mounted = true;
    let fontReady = false;
    let onScreen = false;
    let introduced = false;
    let nearCharacter = false;
    let frame = 0;
    let entrance = 0;
    let choreography: Animation | null = null;
    let playback = 0;
    let currentCel = idle.id;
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

    function draw(name: Clip, elapsed = 0) {
      if (!drawing) return;

      const clip = clips[name];
      const progress = Math.max(0, Math.min(elapsed / clip.duration, 1));
      const index = Math.floor(progress * (clip.frames.length - 1));
      const frame = clip.frames[index];
      if (currentCel === frame.id) return;

      currentCel = frame.id;
      for (const { node, name } of joints) {
        const transform = frame.pose[name];
        if (node.getAttribute("transform") !== transform) node.setAttribute("transform", transform);
      }
      drawing.dataset.cel = frame.id;
    }

    function wave() {
      if (!canMove() || !artwork || choreography || artwork.dataset.waving) return;

      artwork.dataset.waving = "true";
      const start = performance.now();
      function advance(now: number) {
        if (!artwork || !canMove()) return;

        const elapsed = now - start;
        if (elapsed >= waveLength) {
          delete artwork.dataset.waving;
          draw("idle");
          return;
        }

        draw("wave", elapsed);
        playback = requestAnimationFrame(advance);
      }
      draw("wave");
      playback = requestAnimationFrame(advance);
      scheduleBlink(520);
    }

    function stopChoreography() {
      cancelAnimationFrame(playback);
      choreography?.cancel();
      choreography = null;
      draw("idle");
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
      function advance() {
        if (!artwork || choreography !== motion) return;

        const time = Number(motion.currentTime ?? 0);
        let name: Clip = "climb";
        let elapsed = time;

        if (time >= duckEnd) {
          name = "peek";
          elapsed = time - duckEnd;
        } else if (time >= walkEnd) {
          name = "duck";
          elapsed = time - walkEnd;
        } else if (time >= dotStep) {
          name = "hop";
          elapsed = time - dotStep;
        } else if (time >= climbEnd) {
          name = "walk";
          elapsed = (time - climbEnd) % clips.walk.duration;
        }

        if (artwork.dataset.phase !== name) artwork.dataset.phase = name;
        draw(name, elapsed);
        playback = requestAnimationFrame(advance);
      }

      advance();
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
        <g className="sammie-chassis" ref={rig} data-cel={idle.id} stroke="#3b2a40" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
          <g data-joint="leftLeg" transform={idle.pose.leftLeg}>
            <use href={`${sheet}#sammie-left-leg`} />
            <g data-joint="leftBoot" transform={idle.pose.leftBoot}><use href={`${sheet}#sammie-left-boot`} /></g>
          </g>
          <g data-joint="rightLeg" transform={idle.pose.rightLeg}>
            <use href={`${sheet}#sammie-right-leg`} />
            <g data-joint="rightBoot" transform={idle.pose.rightBoot}><use href={`${sheet}#sammie-right-boot`} /></g>
          </g>
          <g data-joint="body" transform={idle.pose.body}>
            <g data-joint="lowerArm" transform={idle.pose.lowerArm}><use href={`${sheet}#sammie-lower-arm`} /></g>
            <g data-joint="shoulder" transform={idle.pose.shoulder}>
              <use href={`${sheet}#sammie-upper-arm`} />
              <g data-joint="elbow" transform={idle.pose.elbow}>
                <use href={`${sheet}#sammie-forearm`} />
                <g data-joint="wrist" transform={idle.pose.wrist}><use href={`${sheet}#sammie-hand`} /></g>
              </g>
            </g>
            <g data-joint="aerial" transform={idle.pose.aerial}><use href={`${sheet}#sammie-aerial`} /></g>
            <use href={`${sheet}#sammie-shell`} />
            <g className="sammie-gaze" stroke="none">
              <g transform="translate(241 247)">
                <g className="sammie-eye"><use href={`${sheet}#sammie-eye-left-art`} /></g>
              </g>
              <g transform="translate(334 240)">
                <g className="sammie-eye"><use href={`${sheet}#sammie-eye-right-art`} /></g>
              </g>
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
