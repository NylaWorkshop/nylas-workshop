import type { Dir, StaffId, VisitorLook } from "./types";
import { hashString, mulberry32, pick, randInt } from "./rng";

export const TILE = 16;

type Ctx = CanvasRenderingContext2D;

export function px(ctx: Ctx, x: number, y: number, color: string, w = 1, h = 1): void {
  ctx.fillStyle = color;
  ctx.fillRect(x | 0, y | 0, w, h);
}

const SKINS = [
  ["#f0c8a0", "#d4a078"],
  ["#e0b080", "#c09060"],
  ["#c48a62", "#a86e4c"],
  ["#a86b45", "#8a5434"],
  ["#8d5a3c", "#6e432c"],
  ["#6b422c", "#523222"],
  ["#f3d2b3", "#d8b08a"],
  ["#d9a07a", "#b87d58"],
] as const;

const HAIRS = [
  ["#1a1218", "#0d0a0e"],
  ["#3a2418", "#24160e"],
  ["#6b3a22", "#4a2616"],
  ["#c9a05a", "#9a7438"],
  ["#e8d8a8", "#c4b078"],
  ["#d8d0c8", "#b0a8a0"],
  ["#7a3a6a", "#542848"],
  ["#2a4a6a", "#1a3048"],
  ["#3a6a4a", "#244832"],
  ["#c45a3a", "#8a3a24"],
  ["#4ad0e8", "#2a90a8"],
  ["#e85ad0", "#a83890"],
] as const;

const CLOTHS = [
  ["#2a2438", "#1a1624"],
  ["#1c2438", "#121828"],
  ["#3a2a22", "#241810"],
  ["#2a3a28", "#1a2618"],
  ["#4a2030", "#301420"],
  ["#243848", "#162430"],
  ["#3a3040", "#241e2c"],
  ["#4a3820", "#302410"],
  ["#1a1a1e", "#0e0e12"],
  ["#5a2848", "#3a1830"],
] as const;

const ACCENTS = ["#e8c97a", "#e85ad0", "#4ad0e8", "#7d9a72", "#f0d78c", "#c9a0e8", "#ff6b8a", "#7af0c8"];
const PANTS = ["#1a1620", "#241c18", "#1c2430", "#2a2218", "#201828"];
const SHOES = ["#2a1c14", "#1a1210", "#3a2a20", "#121018"];

export function lookFromFollower(id: string, username: string): VisitorLook {
  const rng = mulberry32(hashString(`${id}:${username.toLowerCase()}`));
  const skin = pick(rng, SKINS);
  const hair = pick(rng, HAIRS);
  const cloth = pick(rng, CLOTHS);
  return {
    skin: skin[0],
    skinShadow: skin[1],
    hair: hair[0],
    hairDark: hair[1],
    cloth: cloth[0],
    clothDark: cloth[1],
    accent: pick(rng, ACCENTS),
    pants: pick(rng, PANTS),
    shoes: pick(rng, SHOES),
    hairStyle: randInt(rng, 0, 6),
    outfit: randInt(rng, 0, 4),
    accessory: randInt(rng, 0, 5),
    neon: rng() > 0.45,
  };
}

function outline(ctx: Ctx, x: number, y: number, w: number, h: number, color = "#120c10"): void {
  px(ctx, x, y, color, w, 1);
  px(ctx, x, y + h - 1, color, w, 1);
  px(ctx, x, y, color, 1, h);
  px(ctx, x + w - 1, y, color, 1, h);
}

export function drawStaff(
  ctx: Ctx,
  id: StaffId,
  x: number,
  y: number,
  dir: Dir,
  frame: number,
  activity: string,
  tick: number,
): void {
  const bob = activity === "walk" ? (frame % 2 === 0 ? 0 : 1) : Math.sin(tick / 28) > 0.6 ? 1 : 0;
  const ox = Math.round(x);
  const oy = Math.round(y) - bob;
  if (id === "nyla") drawNyla(ctx, ox, oy, dir, frame, activity, tick);
  else if (id === "elowen") drawElowen(ctx, ox, oy, dir, frame, activity, tick);
  else drawTsuki(ctx, ox, oy, dir, frame, activity, tick);
}

function drawNyla(
  ctx: Ctx,
  x: number,
  y: number,
  dir: Dir,
  frame: number,
  activity: string,
  tick: number,
): void {
  const walk = activity === "walk";
  const step = walk ? frame % 4 : 0;
  const leftLeg = step === 1 ? 1 : step === 3 ? -1 : 0;
  const rightLeg = step === 1 ? -1 : step === 3 ? 1 : 0;
  const tailSway = Math.round(Math.sin(tick / 14) * 2);

  // tail
  if (dir !== "up") {
    const tx = dir === "left" ? x + 12 : x - 1;
    px(ctx, tx, y + 18, "#1a1218", 2, 6);
    px(ctx, tx + (dir === "left" ? 1 : -1), y + 23, "#1a1218", 2, 3);
    px(ctx, tx + (dir === "left" ? 2 : -2) + (dir === "down" ? tailSway : 0), y + 25, "#e8c97a", 2, 1);
  } else {
    px(ctx, x + 10, y + 20, "#1a1218", 2, 6);
    px(ctx, x + 11 + tailSway, y + 25, "#e8c97a", 2, 1);
  }

  // legs
  px(ctx, x + 4, y + 22 + leftLeg, "#c48a62", 3, 4);
  px(ctx, x + 9, y + 22 + rightLeg, "#c48a62", 3, 4);
  px(ctx, x + 4, y + 25 + leftLeg, "#1a1218", 3, 2);
  px(ctx, x + 9, y + 25 + rightLeg, "#1a1218", 3, 2);

  // skirt / shorts under top
  px(ctx, x + 3, y + 19, "#1c2438", 10, 4);
  px(ctx, x + 3, y + 19, "#2a3550", 10, 1);

  // torso navy off-shoulder
  px(ctx, x + 3, y + 13, "#1c2438", 10, 7);
  px(ctx, x + 2, y + 14, "#1c2438", 12, 4);
  px(ctx, x + 3, y + 13, "#c9a227", 10, 1);
  px(ctx, x + 2, y + 17, "#c9a227", 1, 1);
  px(ctx, x + 13, y + 17, "#c9a227", 1, 1);
  px(ctx, x + 4, y + 18, "#e8c97a", 8, 1);

  // arms
  const armSwing = walk ? (step === 1 ? 1 : step === 3 ? -1 : 0) : 0;
  px(ctx, x + 1, y + 14 + armSwing, "#c48a62", 2, 5);
  px(ctx, x + 13, y + 14 - armSwing, "#c48a62", 2, 5);
  px(ctx, x + 1, y + 18 + armSwing, "#e8c97a", 2, 1);
  px(ctx, x + 13, y + 18 - armSwing, "#e8c97a", 2, 1);

  if (activity === "read" || activity === "counter") {
    px(ctx, x + 5, y + 16, "#f5f0e6", 6, 4);
    px(ctx, x + 6, y + 17, "#c9a227", 4, 1);
  }
  if (activity === "tea") {
    px(ctx, x + 13, y + 16, "#f5f0e6", 3, 3);
    px(ctx, x + 14, y + 15, "#e8c97a", 1, 1);
  }
  if (activity === "pet") {
    px(ctx, x + 13, y + 18, "#c48a62", 3, 2);
  }

  // neck + choker
  px(ctx, x + 6, y + 12, "#c48a62", 4, 2);
  px(ctx, x + 5, y + 12, "#e8c97a", 6, 1);
  px(ctx, x + 7, y + 13, "#c9a227", 2, 1);

  drawNylaHead(ctx, x, y, dir);
}

function drawNylaHead(ctx: Ctx, x: number, y: number, dir: Dir): void {
  // ears
  px(ctx, x + 1, y + 0, "#1a1218", 4, 5);
  px(ctx, x + 11, y + 0, "#1a1218", 4, 5);
  px(ctx, x + 2, y + 1, "#e8a0a8", 2, 3);
  px(ctx, x + 12, y + 1, "#e8a0a8", 2, 3);
  px(ctx, x + 1, y + 4, "#e8c97a", 1, 1);
  px(ctx, x + 14, y + 4, "#e8c97a", 1, 1);

  // hair bun
  px(ctx, x + 6, y + 1, "#1a1218", 4, 3);
  px(ctx, x + 5, y + 2, "#2a1c22", 6, 2);

  // hair + face
  px(ctx, x + 3, y + 4, "#1a1218", 10, 8);
  if (dir === "up") {
    px(ctx, x + 4, y + 5, "#1a1218", 8, 7);
    px(ctx, x + 5, y + 6, "#2a1c22", 6, 2);
    return;
  }

  px(ctx, x + 4, y + 6, "#c48a62", 8, 6);
  px(ctx, x + 4, y + 11, "#a86e4c", 8, 1);
  // bangs
  px(ctx, x + 4, y + 5, "#1a1218", 8, 2);
  px(ctx, x + 3, y + 6, "#1a1218", 2, 5);
  px(ctx, x + 11, y + 6, "#1a1218", 2, 5);

  if (dir === "down") {
    // gold glasses
    px(ctx, x + 4, y + 7, "#e8c97a", 3, 3);
    px(ctx, x + 9, y + 7, "#e8c97a", 3, 3);
    px(ctx, x + 7, y + 8, "#e8c97a", 2, 1);
    px(ctx, x + 5, y + 8, "#d8e8f0", 1, 1);
    px(ctx, x + 10, y + 8, "#d8e8f0", 1, 1);
    px(ctx, x + 5, y + 9, "#3a2418", 1, 1);
    px(ctx, x + 10, y + 9, "#3a2418", 1, 1);
    px(ctx, x + 7, y + 10, "#a86e4c", 2, 1);
  } else if (dir === "left") {
    px(ctx, x + 4, y + 8, "#e8c97a", 3, 2);
    px(ctx, x + 5, y + 8, "#d8e8f0", 1, 1);
    px(ctx, x + 5, y + 9, "#3a2418", 1, 1);
    px(ctx, x + 3, y + 6, "#1a1218", 3, 5);
  } else {
    px(ctx, x + 9, y + 8, "#e8c97a", 3, 2);
    px(ctx, x + 10, y + 8, "#d8e8f0", 1, 1);
    px(ctx, x + 10, y + 9, "#3a2418", 1, 1);
    px(ctx, x + 10, y + 6, "#1a1218", 3, 5);
  }
}

function drawElowen(
  ctx: Ctx,
  x: number,
  y: number,
  dir: Dir,
  frame: number,
  activity: string,
  tick: number,
): void {
  const walk = activity === "walk";
  const step = walk ? frame % 4 : 0;
  const leftLeg = step === 1 ? 1 : step === 3 ? -1 : 0;
  const rightLeg = step === 1 ? -1 : step === 3 ? 1 : 0;

  // boots
  px(ctx, x + 4, y + 24 + leftLeg, "#5a3a22", 3, 3);
  px(ctx, x + 9, y + 24 + rightLeg, "#5a3a22", 3, 3);
  px(ctx, x + 4, y + 26 + leftLeg, "#3a2414", 3, 1);
  px(ctx, x + 9, y + 26 + rightLeg, "#3a2414", 3, 1);
  // thigh highs
  px(ctx, x + 4, y + 20 + leftLeg, "#2a2428", 3, 5);
  px(ctx, x + 9, y + 20 + rightLeg, "#2a2428", 3, 5);

  // leather skirt
  px(ctx, x + 3, y + 17, "#6b4428", 10, 4);
  px(ctx, x + 3, y + 17, "#8a5a34", 10, 1);
  px(ctx, x + 7, y + 17, "#c9a227", 2, 1);

  // green shirt
  px(ctx, x + 3, y + 12, "#2f6a45", 10, 6);
  px(ctx, x + 4, y + 12, "#3d8256", 8, 1);
  px(ctx, x + 7, y + 13, "#245538", 2, 4);

  const armSwing = walk ? (step === 1 ? 1 : step === 3 ? -1 : 0) : 0;
  px(ctx, x + 1, y + 13 + armSwing, "#2f6a45", 2, 4);
  px(ctx, x + 13, y + 13 - armSwing, "#2f6a45", 2, 4);
  px(ctx, x + 1, y + 16 + armSwing, "#f0c8a0", 2, 3);
  px(ctx, x + 13, y + 16 - armSwing, "#f0c8a0", 2, 3);

  if (activity === "shelf" || activity === "read") {
    px(ctx, x + 5, y + 15, "#c45a3a", 5, 4);
    px(ctx, x + 6, y + 16, "#f5f0e6", 3, 2);
  }

  px(ctx, x + 6, y + 11, "#f0c8a0", 4, 2);
  drawElowenHead(ctx, x, y, dir, tick);
}

function drawElowenHead(ctx: Ctx, x: number, y: number, dir: Dir, tick: number): void {
  // elf ears
  px(ctx, x + 1, y + 6, "#f0c8a0", 2, 3);
  px(ctx, x + 13, y + 6, "#f0c8a0", 2, 3);
  px(ctx, x + 1, y + 7, "#e8b090", 1, 1);
  px(ctx, x + 14, y + 7, "#e8b090", 1, 1);
  // emerald earrings
  const glint = Math.sin(tick / 10) > 0 ? "#7af0c8" : "#2f9a6a";
  px(ctx, x + 1, y + 9, glint, 1, 1);
  px(ctx, x + 14, y + 9, glint, 1, 1);

  // blonde hair with green streak
  px(ctx, x + 3, y + 1, "#f0e0b0", 10, 5);
  px(ctx, x + 2, y + 4, "#e8d8a8", 12, 8);
  px(ctx, x + 2, y + 3, "#7d9a72", 3, 7);
  px(ctx, x + 4, y + 1, "#fff0c8", 4, 1);

  if (dir === "up") {
    px(ctx, x + 3, y + 4, "#e8d8a8", 10, 8);
    px(ctx, x + 3, y + 5, "#7d9a72", 2, 5);
    px(ctx, x + 5, y + 11, "#c4b078", 6, 2);
    return;
  }

  px(ctx, x + 4, y + 6, "#f0c8a0", 8, 6);
  px(ctx, x + 4, y + 5, "#e8d8a8", 8, 2);
  px(ctx, x + 3, y + 6, "#e8d8a8", 2, 6);
  px(ctx, x + 11, y + 6, "#e8d8a8", 2, 6);
  px(ctx, x + 3, y + 6, "#7d9a72", 1, 4);

  if (dir === "down") {
    px(ctx, x + 5, y + 8, "#3a6a4a", 2, 1);
    px(ctx, x + 9, y + 8, "#3a6a4a", 2, 1);
    px(ctx, x + 7, y + 10, "#d4a078", 2, 1);
  } else if (dir === "left") {
    px(ctx, x + 5, y + 8, "#3a6a4a", 2, 1);
    px(ctx, x + 3, y + 6, "#e8d8a8", 3, 6);
  } else {
    px(ctx, x + 9, y + 8, "#3a6a4a", 2, 1);
    px(ctx, x + 10, y + 6, "#e8d8a8", 3, 6);
  }
}

function drawTsuki(
  ctx: Ctx,
  x: number,
  y: number,
  dir: Dir,
  frame: number,
  activity: string,
  tick: number,
): void {
  const walk = activity === "walk";
  const step = walk ? frame % 4 : 0;
  const leftLeg = step === 1 ? 1 : step === 3 ? -1 : 0;
  const rightLeg = step === 1 ? -1 : step === 3 ? 1 : 0;
  const tailWave = Math.round(Math.sin(tick / 12) * 2);

  // fluffy fox tails
  px(ctx, x - 2, y + 16 + tailWave, "#f4f0ea", 4, 7);
  px(ctx, x - 3, y + 18 + tailWave, "#e8e0d8", 3, 5);
  px(ctx, x + 14, y + 16 - tailWave, "#f4f0ea", 4, 7);
  px(ctx, x + 15, y + 18 - tailWave, "#e8e0d8", 3, 5);
  px(ctx, x - 1, y + 22 + tailWave, "#d8d0c8", 2, 2);
  px(ctx, x + 15, y + 22 - tailWave, "#d8d0c8", 2, 2);

  // legs + skirt
  px(ctx, x + 4, y + 22 + leftLeg, "#f3d2b3", 3, 3);
  px(ctx, x + 9, y + 22 + rightLeg, "#f3d2b3", 3, 3);
  px(ctx, x + 4, y + 24 + leftLeg, "#1a1218", 3, 2);
  px(ctx, x + 9, y + 24 + rightLeg, "#1a1218", 3, 2);
  px(ctx, x + 3, y + 18, "#1a1218", 10, 5);
  px(ctx, x + 3, y + 18, "#2a2428", 10, 1);
  px(ctx, x + 4, y + 21, "#c0c0c8", 1, 2);
  px(ctx, x + 11, y + 21, "#c0c0c8", 1, 2);
  px(ctx, x + 5, y + 22, "#8a8a94", 6, 1);

  // oversized black tee
  px(ctx, x + 2, y + 12, "#141418", 12, 7);
  px(ctx, x + 3, y + 12, "#1c1c22", 10, 1);
  // neon pink wolf graphic
  px(ctx, x + 6, y + 14, "#e85ad0", 4, 3);
  px(ctx, x + 5, y + 15, "#e85ad0", 1, 1);
  px(ctx, x + 10, y + 15, "#e85ad0", 1, 1);
  px(ctx, x + 7, y + 15, "#141418", 2, 1);

  const armSwing = walk ? (step === 1 ? 1 : step === 3 ? -1 : 0) : 0;
  px(ctx, x + 1, y + 13 + armSwing, "#141418", 2, 4);
  px(ctx, x + 13, y + 13 - armSwing, "#141418", 2, 4);
  px(ctx, x + 1, y + 16 + armSwing, "#f3d2b3", 2, 3);
  px(ctx, x + 13, y + 16 - armSwing, "#f3d2b3", 2, 3);

  if (activity === "tea") {
    px(ctx, x + 13, y + 16, "#f5f0e6", 3, 3);
    px(ctx, x + 14, y + 15, "#e8c97a", 1, 1);
  }

  px(ctx, x + 6, y + 11, "#f3d2b3", 4, 2);
  px(ctx, x + 5, y + 11, "#1a1218", 6, 1);
  px(ctx, x + 7, y + 12, "#c0c0c8", 2, 1);

  drawTsukiHead(ctx, x, y, dir);
}

function drawTsukiHead(ctx: Ctx, x: number, y: number, dir: Dir): void {
  // tall fluffy fox ears
  px(ctx, x + 0, y - 1, "#f4f0ea", 5, 7);
  px(ctx, x + 11, y - 1, "#f4f0ea", 5, 7);
  px(ctx, x + 1, y + 0, "#f0b8c8", 3, 4);
  px(ctx, x + 12, y + 0, "#f0b8c8", 3, 4);
  px(ctx, x + 0, y + 3, "#c0c0c8", 1, 1);
  px(ctx, x + 15, y + 3, "#c0c0c8", 1, 1);

  // white hair + braid
  px(ctx, x + 3, y + 3, "#f4f0ea", 10, 4);
  px(ctx, x + 2, y + 5, "#f4f0ea", 12, 7);
  px(ctx, x + 12, y + 8, "#e8e0d8", 2, 8);
  px(ctx, x + 13, y + 10, "#d8d0c8", 1, 5);

  if (dir === "up") {
    px(ctx, x + 3, y + 5, "#f4f0ea", 10, 7);
    return;
  }

  px(ctx, x + 4, y + 6, "#f3d2b3", 8, 6);
  px(ctx, x + 4, y + 5, "#f4f0ea", 8, 2);
  px(ctx, x + 3, y + 6, "#f4f0ea", 2, 5);
  px(ctx, x + 11, y + 6, "#f4f0ea", 2, 5);

  if (dir === "down") {
    px(ctx, x + 5, y + 8, "#4ad0e8", 2, 2);
    px(ctx, x + 9, y + 8, "#4ad0e8", 2, 2);
    px(ctx, x + 5, y + 8, "#e8ffff", 1, 1);
    px(ctx, x + 9, y + 8, "#e8ffff", 1, 1);
    px(ctx, x + 7, y + 10, "#d4a078", 2, 1);
  } else if (dir === "left") {
    px(ctx, x + 5, y + 8, "#4ad0e8", 2, 2);
    px(ctx, x + 5, y + 8, "#e8ffff", 1, 1);
  } else {
    px(ctx, x + 9, y + 8, "#4ad0e8", 2, 2);
    px(ctx, x + 9, y + 8, "#e8ffff", 1, 1);
  }
}

export function drawVisitor(
  ctx: Ctx,
  look: VisitorLook,
  x: number,
  y: number,
  dir: Dir,
  frame: number,
  activity: string,
): void {
  const ox = Math.round(x);
  const oy = Math.round(y);
  const walk = activity === "walk" || activity === "enter" || activity === "leave";
  const step = walk ? frame % 4 : 0;
  const leftLeg = step === 1 ? 1 : step === 3 ? -1 : 0;
  const rightLeg = step === 1 ? -1 : step === 3 ? 1 : 0;

  px(ctx, ox + 4, oy + 22 + leftLeg, look.pants, 3, 3);
  px(ctx, ox + 9, oy + 22 + rightLeg, look.pants, 3, 3);
  px(ctx, ox + 4, oy + 24 + leftLeg, look.shoes, 3, 2);
  px(ctx, ox + 9, oy + 24 + rightLeg, look.shoes, 3, 2);

  if (look.outfit === 0) {
    // coat
    px(ctx, ox + 2, oy + 12, look.cloth, 12, 10);
    px(ctx, ox + 3, oy + 12, look.clothDark, 10, 1);
    px(ctx, ox + 7, oy + 13, look.accent, 2, 8);
  } else if (look.outfit === 1) {
    // hoodie
    px(ctx, ox + 3, oy + 12, look.cloth, 10, 9);
    px(ctx, ox + 2, oy + 13, look.cloth, 12, 4);
    px(ctx, ox + 6, oy + 16, look.accent, 4, 1);
  } else if (look.outfit === 2) {
    // cloak
    px(ctx, ox + 2, oy + 12, look.cloth, 12, 11);
    px(ctx, ox + 3, oy + 13, look.clothDark, 10, 2);
    px(ctx, ox + 4, oy + 12, look.accent, 8, 1);
  } else if (look.outfit === 3) {
    // jacket
    px(ctx, ox + 3, oy + 12, look.cloth, 10, 8);
    px(ctx, ox + 3, oy + 19, look.pants, 10, 3);
    px(ctx, ox + 4, oy + 13, look.accent, 1, 5);
    px(ctx, ox + 11, oy + 13, look.accent, 1, 5);
  } else {
    // tunic
    px(ctx, ox + 3, oy + 12, look.cloth, 10, 9);
    px(ctx, ox + 4, oy + 18, look.accent, 8, 1);
  }

  const armSwing = walk ? (step === 1 ? 1 : step === 3 ? -1 : 0) : 0;
  px(ctx, ox + 1, oy + 13 + armSwing, look.cloth, 2, 5);
  px(ctx, ox + 13, oy + 13 - armSwing, look.cloth, 2, 5);
  px(ctx, ox + 1, oy + 17 + armSwing, look.skin, 2, 2);
  px(ctx, ox + 13, oy + 17 - armSwing, look.skin, 2, 2);

  if (activity === "browse" || activity === "read") {
    px(ctx, ox + 5, oy + 16, "#c45a3a", 5, 4);
    px(ctx, ox + 6, oy + 17, "#f5f0e6", 3, 2);
  }
  if (activity === "tea") {
    px(ctx, ox + 13, oy + 16, "#f5f0e6", 3, 3);
  }

  px(ctx, ox + 6, oy + 11, look.skin, 4, 2);
  drawVisitorHead(ctx, look, ox, oy, dir);

  if (look.neon) {
    px(ctx, ox + 2, oy + 14, look.accent, 1, 1);
    px(ctx, ox + 13, oy + 14, look.accent, 1, 1);
  }
}

function drawVisitorHead(ctx: Ctx, look: VisitorLook, x: number, y: number, dir: Dir): void {
  const style = look.hairStyle;
  if (style === 0) {
    px(ctx, x + 3, y + 3, look.hair, 10, 4);
    px(ctx, x + 3, y + 5, look.hair, 10, 3);
  } else if (style === 1) {
    px(ctx, x + 3, y + 2, look.hair, 10, 5);
    px(ctx, x + 2, y + 5, look.hair, 3, 8);
    px(ctx, x + 11, y + 5, look.hair, 3, 8);
  } else if (style === 2) {
    px(ctx, x + 4, y + 1, look.hair, 8, 4);
    px(ctx, x + 3, y + 4, look.hair, 10, 4);
    px(ctx, x + 6, y + 0, look.hairDark, 4, 2);
  } else if (style === 3) {
    // hood
    px(ctx, x + 2, y + 2, look.cloth, 12, 8);
    px(ctx, x + 3, y + 3, look.clothDark, 10, 2);
  } else if (style === 4) {
    // mohawk / neon crest
    px(ctx, x + 3, y + 4, look.hair, 10, 3);
    px(ctx, x + 7, y + 0, look.accent, 2, 5);
  } else if (style === 5) {
    px(ctx, x + 3, y + 3, look.hair, 10, 4);
    px(ctx, x + 2, y + 6, look.hair, 2, 6);
    px(ctx, x + 12, y + 5, look.hair, 2, 4);
  } else {
    px(ctx, x + 3, y + 2, look.hair, 10, 5);
    px(ctx, x + 4, y + 1, look.hairDark, 8, 2);
  }

  if (dir === "up") {
    px(ctx, x + 4, y + 5, look.hair, 8, 6);
    return;
  }

  px(ctx, x + 4, y + 6, look.skin, 8, 6);
  px(ctx, x + 4, y + 11, look.skinShadow, 8, 1);
  if (style !== 3) {
    px(ctx, x + 4, y + 5, look.hair, 8, 2);
    px(ctx, x + 3, y + 6, look.hair, 2, 4);
    px(ctx, x + 11, y + 6, look.hair, 2, 4);
  } else {
    px(ctx, x + 4, y + 6, look.skin, 8, 5);
  }

  if (dir === "down") {
    px(ctx, x + 5, y + 8, "#1a1218", 2, 1);
    px(ctx, x + 9, y + 8, "#1a1218", 2, 1);
    px(ctx, x + 7, y + 10, look.skinShadow, 2, 1);
  } else if (dir === "left") {
    px(ctx, x + 5, y + 8, "#1a1218", 2, 1);
  } else {
    px(ctx, x + 9, y + 8, "#1a1218", 2, 1);
  }

  if (look.accessory === 1) {
    px(ctx, x + 4, y + 8, look.accent, 3, 2);
    px(ctx, x + 9, y + 8, look.accent, 3, 2);
    px(ctx, x + 7, y + 8, look.accent, 2, 1);
  } else if (look.accessory === 2) {
    px(ctx, x + 4, y + 11, look.accent, 8, 1);
  } else if (look.accessory === 3) {
    px(ctx, x + 3, y + 4, look.accent, 10, 1);
  } else if (look.accessory === 4) {
    px(ctx, x + 12, y + 7, look.accent, 1, 2);
  }
}

export function drawCat(ctx: Ctx, x: number, y: number, dir: Dir, frame: number, napping: boolean, tick: number): void {
  const ox = Math.round(x);
  const oy = Math.round(y);
  if (napping) {
    px(ctx, ox + 2, oy + 8, "#1a1218", 12, 5);
    px(ctx, ox + 1, oy + 9, "#1a1218", 3, 3);
    px(ctx, ox + 12, oy + 7, "#1a1218", 3, 3);
    px(ctx, ox + 13, oy + 8, "#e8a0a8", 1, 1);
    px(ctx, ox + 4, oy + 10, "#3a3040", 2, 1);
    const z = Math.floor(tick / 20) % 3;
    px(ctx, ox + 12, oy + 3 - z, "#e8c97a", 2, 1);
    return;
  }
  const step = frame % 2;
  px(ctx, ox + 3, oy + 8, "#1a1218", 10, 5);
  px(ctx, ox + 2, oy + 6, "#1a1218", 4, 4);
  px(ctx, ox + 2, oy + 5, "#1a1218", 2, 2);
  px(ctx, ox + 5, oy + 5, "#1a1218", 2, 2);
  px(ctx, ox + 3, oy + 7, "#e85ad0", 1, 1);
  px(ctx, ox + 5, oy + 7, "#e85ad0", 1, 1);
  const tail = dir === "left" ? ox + 12 : ox + 1;
  px(ctx, tail, oy + 7, "#1a1218", 2, 4);
  px(ctx, ox + 4, oy + 12 + step, "#1a1218", 2, 2);
  px(ctx, ox + 9, oy + 12 + (1 - step), "#1a1218", 2, 2);
}

export function drawShadow(ctx: Ctx, x: number, y: number, w = 10): void {
  ctx.fillStyle = "rgba(10, 8, 6, 0.28)";
  ctx.fillRect(Math.round(x) + 3, Math.round(y) + 25, w, 2);
}

export { outline };
