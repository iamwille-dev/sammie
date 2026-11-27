import { readFile, writeFile } from "node:fs/promises";

const parts = await readFile(new URL("./sammie-parts.svg", import.meta.url), "utf8");
const { framesPerSecond, clips } = JSON.parse(await readFile(new URL("./sammie-poses.json", import.meta.url), "utf8"));
const joints = [
  "rise", "tilt", "lowArm", "shoulder", "elbow", "wrist", "aerial",
  "leftHip", "leftLift", "leftBoot", "rightHip", "rightLift", "rightBoot",
];

function atTime(keys, time) {
  const next = keys.findIndex((key) => key.at >= time);
  if (next < 1) return keys[Math.max(0, next)];

  const before = keys[next - 1];
  const after = keys[next];
  const amount = (time - before.at) / (after.at - before.at);
  return Object.fromEntries(joints.map((joint) => {
    const start = before[joint] ?? 0;
    const end = after[joint] ?? 0;
    return [joint, Number((start + (end - start) * amount).toFixed(2))];
  }));
}

function transforms(pose) {
  return {
    body: `translate(0 ${pose.rise ?? 0}) rotate(${pose.tilt ?? 0} 307 379)`,
    leftLeg: `translate(0 ${pose.leftLift ?? 0}) rotate(${pose.leftHip ?? 0} 237 379)`,
    rightLeg: `translate(0 ${pose.rightLift ?? 0}) rotate(${pose.rightHip ?? 0} 378 379)`,
    leftBoot: `rotate(${pose.leftBoot ?? 0} 220 485)`,
    rightBoot: `rotate(${pose.rightBoot ?? 0} 401 487)`,
    lowerArm: `translate(189 283) rotate(${pose.lowArm ?? 0})`,
    shoulder: `translate(425 279) rotate(${pose.shoulder ?? 0})`,
    elbow: `translate(69 -15) rotate(${pose.elbow ?? 0})`,
    wrist: `translate(17 -53) rotate(${pose.wrist ?? 0})`,
    aerial: `translate(215 159) rotate(${pose.aerial ?? 0})`,
  };
}

function use(id) {
  return `<use href="#${id}"/>`;
}

function drawLeg(side, pose) {
  return `<g transform="${pose[side + "Leg"]}">
    ${use(`sammie-${side}-leg`)}
    <g transform="${pose[side + "Boot"]}">${use(`sammie-${side}-boot`)}</g>
  </g>`;
}

function drawBody(id, pose) {
  return `<g id="${id}" stroke="#3b2a40" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
    ${drawLeg("left", pose)}
    ${drawLeg("right", pose)}
    <g transform="${pose.body}">
      <g transform="${pose.lowerArm}">${use("sammie-lower-arm")}</g>
      <g transform="${pose.shoulder}">
        ${use("sammie-upper-arm")}
        <g transform="${pose.elbow}">
          ${use("sammie-forearm")}
          <g transform="${pose.wrist}">${use("sammie-hand")}</g>
        </g>
      </g>
      <g transform="${pose.aerial}">${use("sammie-aerial")}</g>
      ${use("sammie-shell")}
    </g>
  </g>`;
}

function drawEyes(transform) {
  return `<g transform="${transform}" stroke="none">
    <g transform="translate(241 247)">${use("sammie-eye-left-art")}</g>
    <g transform="translate(334 240)">${use("sammie-eye-right-art")}</g>
  </g>`;
}

const definitions = [];
const manifest = {};

for (const [name, clip] of Object.entries(clips)) {
  const count = name === "idle" ? 1 : Math.round(clip.duration * framesPerSecond / 1000) + 1;
  const frames = Array.from({ length: count }, (_, index) => {
    const pose = transforms(atTime(clip.keys, count === 1 ? 0 : index / (count - 1)));
    const id = `sammie-${name}-${String(index + 1).padStart(2, "0")}`;
    definitions.push(drawBody(id, pose));
    return { id, pose };
  });
  manifest[name] = { duration: clip.duration, frames };
}

function view(x, label, id, pose = false) {
  return `<rect x="${x}" y="192" width="314" height="310" rx="14" fill="#f5e7d8" stroke="#d8cabb"/>
    <path d="M${x + 24} 467h266" stroke="#d8cabb"/>
    <g transform="translate(${x + 19} 227) scale(.445)">${use(id)}${pose ? drawEyes(transforms({}).body) : ""}</g>
    <text x="${x + 19}" y="480" class="label">${label}</text>`;
}

function lane(name, label, detail, top) {
  const clip = clips[name];
  const cels = manifest[name].frames;
  const panels = clip.keys.filter((key) => key.label).map((key, index) => {
    const x = 48 + index * 163;
    const cel = cels[Math.round(key.at * (cels.length - 1))];
    const number = String(index + 1).padStart(2, "0");
    return `<rect x="${x}" y="${top + 22}" width="153" height="155" rx="10" fill="#f7ebdc" stroke="#d8cabb"/>
      <path d="M${x + 12} ${top + 153}h129" stroke="#d8cabb"/>
      <g transform="translate(${x + 7} ${top + 33}) scale(.225)">${use(cel.id)}${drawEyes(cel.pose.body)}</g>
      <text x="${x + 12}" y="${top + 166}" class="cel-label">${number}  ${key.label}</text>`;
  });
  return `<text x="48" y="${top}" class="heading">${label}</text>
    <text x="1340" y="${top}" text-anchor="end" class="detail">${detail}</text>
    ${panels.join("\n")}`;
}

const colors = [
  ["#f18a51", "Enamel"],
  ["#ffe0ac", "Trim"],
  ["#43334f", "Visor"],
  ["#a5ebc6", "LED"],
  ["#3b2a40", "Ink"],
];

const palette = colors.map(([fill, name], index) =>
  `<rect x="1060" y="${226 + 48 * index}" width="42" height="32" rx="7" fill="${fill}" stroke="#3b2a40"/>
  <text x="1121" y="${248 + 48 * index}" class="label">${name}</text><text x="1243" y="${248 + 48 * index}" class="detail">${fill.toUpperCase()}</text>`,
);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1388 1210" role="img" aria-labelledby="sheet-title sheet-description">
  <!-- Generated by build-sammie-sheet.mjs from the editable parts and poses. -->
  <title id="sheet-title">Sammie character and animation sheet</title>
  <desc id="sheet-description">Three character views, a color palette and the key drawings for Sammie’s climb, walk and wave. The vector frame atlas powers the animated hero.</desc>
  <style>
    text{font-family:system-ui,sans-serif;fill:#24182f}
    .title{font-size:69px;font-weight:850;letter-spacing:-3px}
    .heading{font-size:24px;font-weight:800}
    .label{font-size:17px;font-weight:700}
    .detail{font-size:15px;fill:#5d4f5d}
    .cel-label{font-size:13px;font-weight:650}
  </style>
  ${parts}
  <defs>
    ${definitions.join("\n")}
  </defs>
  <rect width="1388" height="1210" fill="#fbf2e1"/>
  <text x="48" y="96" class="title">Sammie.</text>
  <text x="1340" y="71" text-anchor="end" class="heading">Character and animation sheet</text>
  <text x="1340" y="99" text-anchor="end" class="detail">Field-station robot · Vector cels at 24 frames per second</text>
  <path d="M48 131h1292" stroke="#d8cabb"/>
  <text x="48" y="174" class="heading">Character views</text>
  ${view(48, "Front", manifest.idle.frames[0].id, true)}
  ${view(374, "Side", "sammie-profile")}
  ${view(700, "Back", "sammie-back")}
  <rect x="1026" y="192" width="314" height="310" rx="14" fill="#f5e7d8" stroke="#d8cabb"/>
  ${palette.join("\n")}
  <text x="1045" y="480" class="label">Palette</text>
  ${lane("climb", "Climb", "Reach · pull · plant", 552)}
  ${lane("walk", "Walk", "Two-step loop facing the camera", 763)}
  ${lane("wave", "Wave", "Shoulder, elbow and wrist", 974)}
  <path d="M48 1175h1292" stroke="#d8cabb"/>
  <text x="48" y="1197" class="detail">Key drawings shown. The homepage plays the complete frame sequences from this sheet.</text>
</svg>
`;

await Promise.all([
  writeFile(new URL("../public/field-station/sammie-character-sheet.svg", import.meta.url), svg),
  writeFile(new URL("../lib/sammie-sprites.json", import.meta.url), JSON.stringify(manifest) + "\n"),
]);
