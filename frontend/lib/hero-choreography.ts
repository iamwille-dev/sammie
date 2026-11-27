export const climbEnd = 1020;
export const walkEnd = 2660;
export const dotStep = climbEnd + (walkEnd - climbEnd) * 0.75;
export const duckEnd = 3130;
export const peekEnd = 3520;

const drawingSize = 620;
const bootLine = 538;
const bodyCenter = 303;

// Align the rig to the rendered wordmark. The baseline marker tracks the
// browser's line box, while the glyph metrics locate the top of the lowercase m.
export function measureChoreography(artwork: HTMLElement, title: HTMLElement) {
  const scene = artwork.parentElement;
  const baseline = title.querySelector(".hero-baseline");
  const letters = title.firstChild;

  if (!scene || !baseline || !(letters instanceof Text)) return null;

  const painter = document.createElement("canvas").getContext("2d");
  const size = artwork.offsetWidth;
  if (!painter || !size) return null;

  const font = getComputedStyle(title);
  painter.font = `${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
  const ascent = painter.measureText("m").actualBoundingBoxAscent;
  if (!ascent) return null;

  const bounds = scene.getBoundingClientRect();
  const ledge = baseline.getBoundingClientRect().top - bounds.top - ascent;
  const range = document.createRange();

  function glyphCenter(index: number) {
    range.setStart(letters!, index);
    range.setEnd(letters!, index + 1);
    const box = range.getBoundingClientRect();
    return box.left + box.width / 2 - bounds.left;
  }

  const climbX = glyphCenter(1);
  const beforeDot = glyphCenter(3);
  const afterDot = glyphCenter(5);
  const peekX = afterDot - size * 0.06;
  const anchorX = artwork.offsetLeft + size * bodyCenter / drawingSize;
  const anchorY = artwork.offsetTop + size * bootLine / drawingSize;

  function pose(x: number, floor: number, roll = 0) {
    return `translate(${x - anchorX}px, ${floor - anchorY}px) rotate(${roll}deg)`;
  }

  function frame(time: number, x: number, floor: number, roll = 0, easing = "ease-in-out") {
    return { offset: time / peekEnd, transform: pose(x, floor, roll), easing };
  }

  const frames: Keyframe[] = [
    frame(0, climbX - size * 0.17, ledge + size * 0.63, -5),
    frame(270, climbX - size * 0.13, ledge + size * 0.49, -8),
    frame(690, climbX - size * 0.06, ledge + size * 0.19, 4, "cubic-bezier(.16,1,.3,1)"),
    frame(climbEnd, climbX, ledge + 1, 0, "linear"),
  ];

  // Put a weight transfer between footfalls, then step over the i dot to the e.
  const steps = 3;
  for (let step = 0; step < steps; step++) {
    const midpoint = (step + 0.5) / steps;
    const endpoint = (step + 1) / steps;
    frames.push(
      frame(climbEnd + (dotStep - climbEnd) * midpoint, climbX + (beforeDot - climbX) * midpoint, ledge - size * 0.012, step % 2 ? 1 : -1, "linear"),
      frame(climbEnd + (dotStep - climbEnd) * endpoint, climbX + (beforeDot - climbX) * endpoint, ledge + 1, 0, "linear"),
    );
  }

  const dotClearance = Math.max(0, painter.measureText("i").actualBoundingBoxAscent - ascent) + size * 0.035;
  const peekFloor = ledge + size * 0.37;
  frames.push(
    frame(dotStep + 120, beforeDot + (afterDot - beforeDot) * 0.29, ledge - dotClearance, -2, "linear"),
    frame(walkEnd - 115, beforeDot + (afterDot - beforeDot) * 0.72, ledge - dotClearance, 2, "linear"),
    frame(walkEnd, afterDot, ledge + 1, 0, "ease-in"),
    frame(duckEnd, peekX, ledge + size * 0.73, 5, "cubic-bezier(.16,1,.3,1)"),
    frame(peekEnd, peekX, peekFloor, 3),
  );

  return { frames, ledge, rest: pose(peekX, peekFloor, 3) };
}
