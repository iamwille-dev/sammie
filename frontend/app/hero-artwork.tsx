"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { createHeroRenderer } from "../lib/hero-animation";

const waveDuration = 1380;
const blinkDuration = 200;

function clamp(value: number) {
  return Math.max(-1, Math.min(1, value));
}

export function HeroArtwork() {
  const stage = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const artwork = stage.current;
    const photo = image.current;
    const layer = canvas.current;

    if (!artwork || !photo || !layer) return;

    const hero = artwork.closest(".hero") ?? artwork;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let renderer: ReturnType<typeof createHeroRenderer> = null;
    let visible = false;
    let greeted = false;
    let pointerOnArtwork = false;
    let frame = 0;
    let blinkTimer = 0;
    let gazeTimer = 0;
    let waveStart = -Infinity;
    let blinkElapsed = blinkDuration;
    let lastDraw = 0;
    let lookX = 0;
    let lookY = 0;
    let targetX = 0;
    let targetY = 0;

    function requestDraw() {
      if (!frame && renderer && visible && !preference.matches && !document.hidden) {
        frame = window.requestAnimationFrame(draw);
      }
    }

    function draw(now: number) {
      frame = 0;
      if (!renderer || !layer) return;

      const elapsed = Math.min(lastDraw ? now - lastDraw : 16, 50);
      const ease = 1 - Math.exp(-elapsed / 86);
      lastDraw = now;
      lookX += (targetX - lookX) * ease;
      lookY += (targetY - lookY) * ease;

      const waveProgress = Math.max(0, Math.min(1, (now - waveStart) / waveDuration));
      const wave = (0.27 * Math.sin(waveProgress * Math.PI * 4.5) + 0.06)
        * Math.sin(waveProgress * Math.PI);
      const blinkProgress = blinkElapsed / blinkDuration;
      const openness = 1 - 0.94 * Math.sin(blinkProgress * Math.PI) ** 2;
      blinkElapsed = Math.min(blinkElapsed + elapsed, blinkDuration);

      renderer.draw(wave, lookX * 17, lookY * 8, openness);
      if (!layer.dataset.ready) layer.dataset.ready = "true";

      const movingEyes = Math.abs(targetX - lookX) > 0.008 || Math.abs(targetY - lookY) > 0.008;
      if (waveProgress < 1 || blinkProgress < 1 || movingEyes) requestDraw();
    }

    function blinkAfter(delay: number) {
      window.clearTimeout(blinkTimer);
      blinkTimer = window.setTimeout(() => {
        blinkElapsed = 0;
        requestDraw();
      }, delay);
    }

    function greet(delay = 0) {
      const now = performance.now();
      if (now - waveStart < waveDuration) return;

      waveStart = now + delay;
      blinkAfter(delay + 670);
      requestDraw();
    }

    function resize() {
      if (!renderer || !artwork || !visible) return;

      // Client dimensions match the CSS image box before its ancestor scales it.
      const { clientWidth, clientHeight } = artwork;
      if (clientWidth && clientHeight) {
        renderer.resize(clientWidth, clientHeight);
        requestDraw();
      }
    }

    function suspend() {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(blinkTimer);
      window.clearTimeout(gazeTimer);
      frame = 0;
      blinkElapsed = blinkDuration;
      pointerOnArtwork = false;
      targetX = 0;
      targetY = 0;
    }

    function activate() {
      if (!layer || !photo) return;

      if (preference.matches || !visible || document.hidden) {
        suspend();
        if (preference.matches) delete layer.dataset.ready;
        return;
      }

      if (!photo.complete || !photo.naturalWidth) return;

      renderer ??= createHeroRenderer(layer, photo);
      if (!renderer) return;

      resize();
      if (!greeted) {
        greeted = true;
        greet(320);
      }
    }

    function lookAt(event: PointerEvent) {
      if (!artwork) return;

      const box = artwork.getBoundingClientRect();
      targetX = clamp((event.clientX - box.left) / box.width * 2 - 1);
      targetY = clamp((event.clientY - box.top) / box.height * 2 - 1);
      requestDraw();
    }

    function follow(event: PointerEvent) {
      if (!renderer || !visible || preference.matches || document.hidden || event.pointerType === "touch") return;

      const bounds = hero.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
        resetLook();
        return;
      }

      const onArtwork = event.target instanceof Node && artwork?.contains(event.target);
      if (onArtwork && !pointerOnArtwork) greet();
      pointerOnArtwork = Boolean(onArtwork);
      lookAt(event);
    }

    function resetLook() {
      pointerOnArtwork = false;
      targetX = 0;
      targetY = 0;
      requestDraw();
    }

    function tap(event: PointerEvent) {
      if (event.pointerType !== "touch" || preference.matches || !renderer) return;

      lookAt(event);
      greet();
      window.clearTimeout(gazeTimer);
      gazeTimer = window.setTimeout(resetLook, waveDuration);
    }

    function contextLost(event: Event) {
      event.preventDefault();
      renderer = null;
      suspend();
      if (layer) delete layer.dataset.ready;
    }

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      activate();
    });
    const size = new ResizeObserver(resize);

    intersection.observe(artwork);
    size.observe(artwork);
    photo.addEventListener("load", activate);
    layer.addEventListener("webglcontextlost", contextLost);
    layer.addEventListener("webglcontextrestored", activate);
    artwork.addEventListener("pointerdown", tap, { passive: true });
    document.addEventListener("pointermove", follow, { passive: true });
    document.documentElement.addEventListener("pointerleave", resetLook);
    document.addEventListener("visibilitychange", activate);
    preference.addEventListener("change", activate);

    return () => {
      suspend();
      intersection.disconnect();
      size.disconnect();
      photo.removeEventListener("load", activate);
      layer.removeEventListener("webglcontextlost", contextLost);
      layer.removeEventListener("webglcontextrestored", activate);
      artwork.removeEventListener("pointerdown", tap);
      document.removeEventListener("pointermove", follow);
      document.documentElement.removeEventListener("pointerleave", resetLook);
      document.removeEventListener("visibilitychange", activate);
      preference.removeEventListener("change", activate);
      renderer?.dispose();
      delete layer.dataset.ready;
    };
  }, []);

  return (
    <div className="artwork-motion" ref={stage}>
      <div className="artwork-pan">
        <Image
          ref={image}
          src="/field-station/sammie-arrival.webp"
          alt="An orange field-station robot waves from a lavender salt flat."
          width={1536}
          height={1024}
          preload
          unoptimized
        />
        <canvas className="hero-animation" ref={canvas} aria-hidden="true" />
      </div>
      <span className="viewfinder" aria-hidden="true" />
    </div>
  );
}
