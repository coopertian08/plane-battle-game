"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

const WORLD_WIDTH = 1600;
const WORLD_HEIGHT = 1000;
const VIEW_WIDTH = 980;
const VIEW_HEIGHT = 620;
const MISSION_KILLS = 12;

type TankId = "sherman" | "t34" | "tiger";
type Phase = "briefing" | "battle" | "paused" | "victory" | "defeat";
type EnemyType = "panzer" | "tiger" | "scout";
type Side = "player" | "enemy";
type ArmorZone = "front" | "side" | "rear" | "turret";

type ArmorProfile = Record<ArmorZone, number> & { roof: number };
type PenetrationProfile = { at100: number; at500: number; at1000: number };
type ShellType = "APCBC";

const TANK_IMAGE_URLS: Record<TankId, string> = {
  sherman: "/tank-sherman.png",
  t34: "/tank-t34.png",
  tiger: "/tank-tiger.png",
};

const ENEMY_IMAGE_URLS: Record<EnemyType, string> = {
  scout: "/tank-stuart.png",
  panzer: "/tank-panzer4.png",
  tiger: "/tank-tiger.png",
};

type TankSpec = {
  id: TankId;
  name: string;
  shortName: string;
  faction: string;
  role: string;
  blurb: string;
  hp: number;
  speed: number;
  reload: number;
  damage: number;
  armorProfile: ArmorProfile;
  gunCaliber: number;
  muzzleVelocity: number;
  shellType: ShellType;
  penetration: PenetrationProfile;
  color: string;
  accent: string;
};

type Wall = { x: number; y: number; w: number; h: number; kind: "sandbag" | "ruin" | "hedge" };
type Enemy = {
  id: number;
  x: number;
  y: number;
  angle: number;
  turret: number;
  hp: number;
  maxHp: number;
  type: EnemyType;
  fireCooldown: number;
  hitFlash: number;
  speed: number;
};
type EnemySpec = {
  hp: number;
  speed: number;
  damage: number;
  reload: number;
  color: string;
  radius: number;
  armorProfile: ArmorProfile;
  gunCaliber: number;
  muzzleVelocity: number;
  shellType: ShellType;
  penetration: PenetrationProfile;
};
type Shell = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  owner: Side;
  life: number;
  damage: number;
  caliber: number;
  muzzleVelocity: number;
  shellType: ShellType;
  penetration: PenetrationProfile;
  trail: { x: number; y: number }[];
};
type Particle = { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; size: number; smoke?: boolean };
type Crater = { x: number; y: number; r: number };
type GameState = {
  tank: TankId;
  player: { x: number; y: number; angle: number; turret: number; hp: number; maxHp: number; reload: number; ammo: number; maxAmmo: number; hitFlash: number };
  enemies: Enemy[];
  shells: Shell[];
  particles: Particle[];
  craters: Crater[];
  walls: Wall[];
  wave: number;
  kills: number;
  score: number;
  time: number;
  spawnTimer: number;
  nextEnemyId: number;
  shake: number;
  hitNotice: { text: string; color: string; until: number } | null;
};
type Viewport = { scale: number; x: number; y: number; dpr: number };

const TANKS: Record<TankId, TankSpec> = {
  sherman: {
    id: "sherman",
    name: "M4A3E8 SHERMAN",
    shortName: "SHERMAN",
    faction: "美国 · 第 4 装甲师",
    role: "全能突击",
    blurb: "可靠、灵活，适合在村庄和田野间快速换位。",
    hp: 120,
    speed: 3.35,
    reload: 520,
    damage: 30,
    armorProfile: { front: 63, side: 38, rear: 38, turret: 76, roof: 25 },
    gunCaliber: 76,
    muzzleVelocity: 792,
    shellType: "APCBC",
    penetration: { at100: 109, at500: 96, at1000: 84 },
    color: "#7c8c58",
    accent: "#d6c895",
  },
  t34: {
    id: "t34",
    name: "T-34-85",
    shortName: "T-34",
    faction: "苏联 · 近卫坦克军",
    role: "机动猎手",
    blurb: "优秀的履带机动性，冲过火线后从侧翼撕开装甲。",
    hp: 108,
    speed: 3.8,
    reload: 450,
    damage: 27,
    armorProfile: { front: 45, side: 45, rear: 45, turret: 90, roof: 20 },
    gunCaliber: 85,
    muzzleVelocity: 792,
    shellType: "APCBC",
    penetration: { at100: 105, at500: 95, at1000: 85 },
    color: "#65744b",
    accent: "#b9bd91",
  },
  tiger: {
    id: "tiger",
    name: "TIGER I",
    shortName: "TIGER",
    faction: "德国 · 第 501 重装甲营",
    role: "重装猎杀",
    blurb: "火力与装甲最强，但转向较慢，需要提前预判炮塔方向。",
    hp: 170,
    speed: 2.55,
    reload: 760,
    damage: 52,
    armorProfile: { front: 100, side: 80, rear: 80, turret: 100, roof: 25 },
    gunCaliber: 88,
    muzzleVelocity: 773,
    shellType: "APCBC",
    penetration: { at100: 138, at500: 125, at1000: 110 },
    color: "#9a8b5d",
    accent: "#ead7a0",
  },
};

const ENEMY_SPECS: Record<EnemyType, EnemySpec> = {
  scout: { hp: 30, speed: 1.7, damage: 9, reload: 1750, color: "#5d674a", radius: 24, armorProfile: { front: 25, side: 15, rear: 15, turret: 25, roof: 10 }, gunCaliber: 37, muzzleVelocity: 792, shellType: "APCBC", penetration: { at100: 48, at500: 36, at1000: 26 } },
  panzer: { hp: 58, speed: 1.05, damage: 15, reload: 1450, color: "#596044", radius: 29, armorProfile: { front: 80, side: 30, rear: 20, turret: 50, roof: 15 }, gunCaliber: 75, muzzleVelocity: 750, shellType: "APCBC", penetration: { at100: 91, at500: 75, at1000: 60 } },
  tiger: { hp: 105, speed: 0.72, damage: 24, reload: 1900, color: "#736646", radius: 35, armorProfile: { front: 100, side: 80, rear: 80, turret: 100, roof: 25 }, gunCaliber: 88, muzzleVelocity: 773, shellType: "APCBC", penetration: { at100: 138, at500: 125, at1000: 110 } },
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const angleTo = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.atan2(b.y - a.y, b.x - a.x);
const normalizeAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const lerpAngle = (from: number, to: number, amount: number) => from + normalizeAngle(to - from) * amount;

function createWalls(): Wall[] {
  return [
    { x: 180, y: 190, w: 260, h: 28, kind: "hedge" },
    { x: 1040, y: 145, w: 330, h: 26, kind: "hedge" },
    { x: 720, y: 250, w: 190, h: 34, kind: "sandbag" },
    { x: 190, y: 720, w: 270, h: 34, kind: "sandbag" },
    { x: 1030, y: 720, w: 260, h: 34, kind: "sandbag" },
    { x: 610, y: 650, w: 280, h: 48, kind: "ruin" },
    { x: 120, y: 420, w: 150, h: 84, kind: "ruin" },
    { x: 1285, y: 420, w: 160, h: 84, kind: "ruin" },
  ];
}

function createGame(tank: TankId): GameState {
  const spec = TANKS[tank];
  return {
    tank,
    player: {
      x: WORLD_WIDTH / 2,
      y: WORLD_HEIGHT - 155,
      angle: -Math.PI / 2,
      turret: -Math.PI / 2,
      hp: spec.hp,
      maxHp: spec.hp,
      reload: 0,
      ammo: 8,
      maxAmmo: 8,
      hitFlash: 0,
    },
    enemies: [],
    shells: [],
    particles: [],
    craters: [],
    walls: createWalls(),
    wave: 1,
    kills: 0,
    score: 0,
    time: 0,
    spawnTimer: 300,
    nextEnemyId: 1,
    shake: 0,
    hitNotice: null,
  };
}

function isBlocked(x: number, y: number, radius: number, walls: Wall[]) {
  return walls.some((wall) => {
    const nearestX = clamp(x, wall.x, wall.x + wall.w);
    const nearestY = clamp(y, wall.y, wall.y + wall.h);
    return Math.hypot(x - nearestX, y - nearestY) < radius;
  });
}

function addExplosion(state: GameState, x: number, y: number, color: string, size = 1) {
  for (let index = 0; index < 16; index += 1) {
    const direction = Math.random() * Math.PI * 2;
    const speed = (Math.random() * 2.8 + 1.1) * size;
    state.particles.push({ x, y, vx: Math.cos(direction) * speed, vy: Math.sin(direction) * speed, life: 360 + Math.random() * 360, maxLife: 720, color, size: Math.random() * 4 + 2, smoke: index % 4 === 0 });
  }
  state.craters.push({ x, y, r: 15 + Math.random() * 9 });
  state.shake = Math.max(state.shake, 10 * size);
}

function spawnEnemy(state: GameState) {
  const roll = Math.random();
  const type: EnemyType = state.wave >= 3 && roll > 0.72 ? "tiger" : roll > 0.45 ? "panzer" : "scout";
  const side = Math.floor(Math.random() * 3);
  let x = side === 0 ? 72 : side === 1 ? WORLD_WIDTH - 72 : 300 + Math.random() * 1000;
  let y = side === 2 ? 82 : 180 + Math.random() * 190;
  if (side === 1) y = 180 + Math.random() * 540;
  if (isBlocked(x, y, 40, state.walls)) {
    x = 820;
    y = 115;
  }
  const spec = ENEMY_SPECS[type];
  const hpScale = 1 + (state.wave - 1) * 0.12;
  state.enemies.push({ id: state.nextEnemyId++, x, y, angle: Math.PI / 2, turret: Math.PI / 2, hp: spec.hp * hpScale, maxHp: spec.hp * hpScale, type, fireCooldown: 700 + Math.random() * 900, hitFlash: 0, speed: spec.speed });
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawTank(ctx: CanvasRenderingContext2D, x: number, y: number, bodyAngle: number, turretAngle: number, spec: TankSpec | { color: string }, radius: number, flash = 0, enemy = false, image?: HTMLImageElement) {
  if (image?.complete && image.naturalWidth > 0) {
    ctx.save();
    ctx.translate(x + 5, y + 10);
    ctx.rotate(bodyAngle);
    ctx.fillStyle = "rgba(19, 25, 20, .42)";
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.55, radius * 1.08, radius * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(bodyAngle);
    const imageSize = radius * 3.05;
    ctx.globalAlpha = flash > 0 ? 0.78 : 1;
    ctx.drawImage(image, -imageSize / 2, -imageSize / 2, imageSize, imageSize);
    if (flash > 0) {
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = "rgba(255, 226, 153, .65)";
      ctx.fillRect(-imageSize / 2, -imageSize / 2, imageSize, imageSize);
    }
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(x + 4, y + 8);
  ctx.rotate(bodyAngle);
  ctx.fillStyle = "rgba(19, 25, 20, .34)";
  drawRoundedRect(ctx, -radius * 0.9, -radius * 0.54, radius * 1.8, radius * 1.08, radius * 0.26);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bodyAngle);
  ctx.fillStyle = "#2a3027";
  drawRoundedRect(ctx, -radius * 0.96, -radius * 0.64, radius * 1.92, radius * 1.28, radius * 0.22);
  ctx.fill();
  ctx.fillStyle = "#424a38";
  drawRoundedRect(ctx, -radius * 0.82, -radius * 0.5, radius * 1.64, radius, radius * 0.18);
  ctx.fill();
  ctx.fillStyle = flash > 0 ? "#e7d69a" : spec.color;
  drawRoundedRect(ctx, -radius * 0.68, -radius * 0.4, radius * 1.36, radius * 0.8, radius * 0.16);
  ctx.fill();
  ctx.fillStyle = enemy ? "#37402f" : "rgba(230, 219, 170, .22)";
  ctx.fillRect(-radius * 0.58, -radius * 0.31, radius * 0.45, radius * 0.62);
  ctx.fillRect(radius * 0.16, -radius * 0.31, radius * 0.45, radius * 0.62);
  ctx.strokeStyle = "rgba(14, 18, 14, .8)";
  ctx.lineWidth = 2;
  ctx.strokeRect(-radius * 0.68, -radius * 0.4, radius * 1.36, radius * 0.8);
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turretAngle);
  ctx.fillStyle = "#272d24";
  ctx.fillRect(0, -radius * 0.13, radius * 1.2, radius * 0.26);
  ctx.fillStyle = spec.color;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(19, 24, 17, .86)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = enemy ? "#3b4330" : "#a1a171";
  ctx.beginPath();
  ctx.arc(radius * 0.04, 0, radius * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMap(ctx: CanvasRenderingContext2D, state: GameState, time: number) {
  ctx.fillStyle = "#7b8560";
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.fillStyle = "rgba(212, 199, 133, .07)";
  for (let y = 0; y < WORLD_HEIGHT; y += 52) ctx.fillRect(0, y + ((time / 80) % 52), WORLD_WIDTH, 1);
  ctx.fillStyle = "rgba(40, 53, 35, .16)";
  ctx.fillRect(470, 0, 45, WORLD_HEIGHT);
  ctx.fillRect(1125, 0, 32, WORLD_HEIGHT);
  ctx.fillStyle = "rgba(215, 198, 142, .12)";
  ctx.fillRect(0, 492, WORLD_WIDTH, 9);
  ctx.fillStyle = "#a99c70";
  ctx.fillRect(0, 465, WORLD_WIDTH, 62);
  ctx.fillStyle = "rgba(255, 247, 210, .28)";
  for (let x = -30; x < WORLD_WIDTH; x += 76) ctx.fillRect(x, 492, 42, 4);
  ctx.fillStyle = "rgba(53, 63, 41, .26)";
  ctx.fillRect(30, 38, 1540, 14);
  ctx.fillRect(30, 948, 1540, 14);

  for (const crater of state.craters) {
    ctx.fillStyle = "rgba(55, 53, 37, .33)";
    ctx.beginPath();
    ctx.ellipse(crater.x, crater.y, crater.r * 1.35, crater.r * 0.72, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(224, 202, 140, .18)";
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  for (const wall of state.walls) {
    if (wall.kind === "hedge") {
      ctx.fillStyle = "#42533d";
      drawRoundedRect(ctx, wall.x, wall.y, wall.w, wall.h, 14);
      ctx.fill();
      ctx.fillStyle = "rgba(166, 173, 100, .38)";
      for (let x = wall.x + 12; x < wall.x + wall.w; x += 28) {
        ctx.beginPath();
        ctx.arc(x, wall.y + 12 + Math.sin(x) * 3, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (wall.kind === "sandbag") {
      ctx.fillStyle = "#554d36";
      drawRoundedRect(ctx, wall.x, wall.y, wall.w, wall.h, 10);
      ctx.fill();
      ctx.fillStyle = "#a18e61";
      for (let x = wall.x + 14; x < wall.x + wall.w - 8; x += 26) {
        ctx.beginPath();
        ctx.ellipse(x, wall.y + 16, 14, 9, 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = "#5e5d48";
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
      ctx.fillStyle = "#8f896a";
      for (let x = wall.x + 10; x < wall.x + wall.w; x += 28) {
        for (let y = wall.y + 8; y < wall.y + wall.h; y += 22) ctx.fillRect(x + ((y / 22) % 2) * 8, y, 18, 12);
      }
      ctx.fillStyle = "rgba(31, 35, 26, .35)";
      ctx.fillRect(wall.x + wall.w * 0.44, wall.y + wall.h * 0.42, wall.w * 0.18, wall.h * 0.58);
    }
  }

  ctx.fillStyle = "rgba(24, 33, 23, .38)";
  ctx.font = "700 12px monospace";
  ctx.fillText("SECTOR ECHO · 1944", 70, 92);
  ctx.fillText("N", 789, 88);
  ctx.fillRect(797, 96, 2, 42);
}

function drawShell(ctx: CanvasRenderingContext2D, shell: Shell) {
  ctx.save();
  if (shell.trail.length > 1) {
    ctx.strokeStyle = shell.owner === "player" ? "rgba(250, 220, 118, .62)" : "rgba(245, 133, 81, .45)";
    ctx.lineWidth = shell.owner === "player" ? 2.5 : 2;
    ctx.beginPath();
    shell.trail.forEach((point, index) => index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y));
    ctx.stroke();
  }
  ctx.fillStyle = shell.owner === "player" ? "#ffe9a3" : "#ff9a62";
  ctx.shadowColor = ctx.fillStyle;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(shell.x, shell.y, shell.owner === "player" ? 4 : 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  for (const particle of particles) {
    const alpha = clamp(particle.life / particle.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha * (particle.smoke ? 0.58 : 0.9);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size * (particle.smoke ? 1.8 : 1), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawCrosshair(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.strokeStyle = "rgba(241, 226, 164, .92)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, 16, 0, Math.PI * 2);
  ctx.moveTo(x - 25, y);
  ctx.lineTo(x - 8, y);
  ctx.moveTo(x + 8, y);
  ctx.lineTo(x + 25, y);
  ctx.moveTo(x, y - 25);
  ctx.lineTo(x, y - 8);
  ctx.moveTo(x, y + 8);
  ctx.lineTo(x, y + 25);
  ctx.stroke();
  ctx.fillStyle = "#f1d77d";
  ctx.beginPath();
  ctx.arc(x, y, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function interpolatePenetration(profile: PenetrationProfile, distanceMeters: number) {
  if (distanceMeters <= 100) return profile.at100;
  if (distanceMeters <= 500) return profile.at100 + (profile.at500 - profile.at100) * ((distanceMeters - 100) / 400);
  return profile.at500 + (profile.at1000 - profile.at500) * clamp((distanceMeters - 500) / 500, 0, 1);
}

function resolveShellHit(shell: Shell, target: { x: number; y: number }, bodyAngle: number, radius: number, armorProfile: ArmorProfile) {
  const distanceMeters = clamp(distance({ x: shell.x, y: shell.y }, target) * 0.65, 50, 1200);
  const incomingAngle = Math.atan2(-shell.vy, -shell.vx);
  const relativeAngle = Math.abs(normalizeAngle(incomingAngle - bodyAngle));
  const centralHit = distance({ x: shell.x, y: shell.y }, target) < radius * 0.46;
  const zone: ArmorZone = centralHit ? "turret" : relativeAngle < Math.PI * 0.35 ? "front" : relativeAngle > Math.PI * 0.65 ? "rear" : "side";
  const normalAngle = zone === "front" ? bodyAngle : zone === "rear" ? bodyAngle + Math.PI : zone === "side" ? bodyAngle + Math.PI / 2 : bodyAngle;
  const obliquity = Math.max(0.35, Math.abs(Math.cos(normalizeAngle(incomingAngle - normalAngle))));
  const nominalArmor = armorProfile[zone];
  const effectiveArmor = nominalArmor / obliquity;
  const penetration = interpolatePenetration(shell.penetration, distanceMeters);
  const ratio = penetration / effectiveArmor;
  const penetrated = ratio >= 1;
  const shock = !penetrated && ratio >= 0.78;
  const damage = penetrated ? Math.round(clamp(shell.damage * (0.72 + ratio * 0.55), shell.damage * 0.72, shell.damage * 1.55)) : shock ? Math.max(2, Math.round(shell.damage * 0.12)) : 0;
  return { zone, nominalArmor, effectiveArmor, penetration, distanceMeters, penetrated, shock, damage };
}

function hitNoticeText(shell: Shell, hit: ReturnType<typeof resolveShellHit>) {
  const zoneLabel = hit.zone === "front" ? "前装甲" : hit.zone === "rear" ? "后装甲" : hit.zone === "side" ? "侧装甲" : "炮塔";
  const result = hit.penetrated ? "穿透" : hit.shock ? "震荡" : "跳弹";
  return `${shell.caliber}mm ${shell.shellType} · ${zoneLabel} ${Math.round(hit.nominalArmor)}mm · ${Math.round(hit.penetration)}mm ${result}`;
}

function drawHitNotice(ctx: CanvasRenderingContext2D, state: GameState, camera: { x: number; y: number }) {
  if (!state.hitNotice) return;
  const alpha = clamp((state.hitNotice.until - state.time) / 380, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "rgba(18, 24, 17, .78)";
  ctx.fillRect(camera.x + VIEW_WIDTH / 2 - 190, camera.y + 88, 380, 28);
  ctx.fillStyle = state.hitNotice.color;
  ctx.font = "800 12px monospace";
  ctx.textAlign = "center";
  ctx.fillText(state.hitNotice.text, camera.x + VIEW_WIDTH / 2, camera.y + 106);
  ctx.restore();
}

function addShell(state: GameState, owner: Side, x: number, y: number, angle: number, spec: { damage: number; gunCaliber: number; muzzleVelocity: number; shellType: ShellType; penetration: PenetrationProfile }) {
  const speed = 5.5 + spec.muzzleVelocity / 95;
  state.shells.push({ x: x + Math.cos(angle) * 42, y: y + Math.sin(angle) * 42, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, owner, life: 1200, damage: spec.damage, caliber: spec.gunCaliber, muzzleVelocity: spec.muzzleVelocity, shellType: spec.shellType, penetration: spec.penetration, trail: [] });
}

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<GameState>(createGame("sherman"));
  const tankImagesRef = useRef<Partial<Record<TankId, HTMLImageElement>>>({});
  const enemyImagesRef = useRef<Partial<Record<EnemyType, HTMLImageElement>>>({});
  const keysRef = useRef<Record<string, boolean>>({});
  const aimRef = useRef({ x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 });
  const firingRef = useRef(false);
  const phaseRef = useRef<Phase>("briefing");
  const viewportRef = useRef<Viewport>({ scale: 1, x: 0, y: 0, dpr: 1 });
  const rafRef = useRef<number | null>(null);
  const selectedTankRef = useRef<TankId>("sherman");
  const [selectedTank, setSelectedTank] = useState<TankId>("sherman");
  const [phase, setPhase] = useState<Phase>("briefing");
  const [stats, setStats] = useState({ hp: TANKS.sherman.hp, maxHp: TANKS.sherman.hp, ammo: 8, maxAmmo: 8, kills: 0, score: 0, wave: 1 });

  useEffect(() => { selectedTankRef.current = selectedTank; }, [selectedTank]);
  useEffect(() => { phaseRef.current = phase; }, [phase]);

  const resetBattle = useCallback((tank: TankId) => {
    const next = createGame(tank);
    gameRef.current = next;
    setStats({ hp: next.player.hp, maxHp: next.player.maxHp, ammo: next.player.ammo, maxAmmo: next.player.maxAmmo, kills: 0, score: 0, wave: 1 });
  }, []);

  const beginBattle = useCallback(() => {
    resetBattle(selectedTankRef.current);
    phaseRef.current = "battle";
    setPhase("battle");
  }, [resetBattle]);

  const togglePause = useCallback(() => {
    setPhase((current) => {
      if (current === "battle") { phaseRef.current = "paused"; return "paused"; }
      if (current === "paused") { phaseRef.current = "battle"; return "battle"; }
      return current;
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    for (const tank of Object.keys(TANK_IMAGE_URLS) as TankId[]) {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => { tankImagesRef.current[tank] = image; };
      image.src = TANK_IMAGE_URLS[tank];
    }
    for (const enemyType of Object.keys(ENEMY_IMAGE_URLS) as EnemyType[]) {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => { enemyImagesRef.current[enemyType] = image; };
      image.src = ENEMY_IMAGE_URLS[enemyType];
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      const scale = Math.min(rect.width / VIEW_WIDTH, rect.height / VIEW_HEIGHT);
      viewportRef.current = { scale, x: (rect.width - VIEW_WIDTH * scale) / 2, y: (rect.height - VIEW_HEIGHT * scale) / 2, dpr };
    };
    resize();
    window.addEventListener("resize", resize);

    const getCamera = () => {
      const player = gameRef.current.player;
      return { x: clamp(player.x - VIEW_WIDTH / 2, 0, WORLD_WIDTH - VIEW_WIDTH), y: clamp(player.y - VIEW_HEIGHT / 2, 0, WORLD_HEIGHT - VIEW_HEIGHT) };
    };
    const toWorld = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const viewport = viewportRef.current;
      const camera = getCamera();
      return { x: clamp((clientX - rect.left - viewport.x) / viewport.scale + camera.x, 0, WORLD_WIDTH), y: clamp((clientY - rect.top - viewport.y) / viewport.scale + camera.y, 0, WORLD_HEIGHT) };
    };
    const handlePointerMove = (event: PointerEvent) => { aimRef.current = toWorld(event.clientX, event.clientY); };
    const handlePointerDown = (event: PointerEvent) => {
      if (phaseRef.current !== "battle") return;
      aimRef.current = toWorld(event.clientX, event.clientY);
      firingRef.current = true;
      canvas.setPointerCapture(event.pointerId);
    };
    const handlePointerUp = () => { firingRef.current = false; };
    canvas.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("pointerdown", handlePointerDown);
    canvas.addEventListener("pointerup", handlePointerUp);
    canvas.addEventListener("pointercancel", handlePointerUp);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) event.preventDefault();
      keysRef.current[event.code] = true;
      if (event.code === "KeyP" || event.code === "Escape") togglePause();
      if (event.code === "Space") firingRef.current = true;
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      keysRef.current[event.code] = false;
      if (event.code === "Space") firingRef.current = false;
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    let last = performance.now();
    let lastUiSync = 0;
    const loop = (now: number) => {
      const delta = Math.min(32, now - last);
      last = now;
      const state = gameRef.current;
      const viewport = viewportRef.current;
      const dt = delta / 16.67;
      if (phaseRef.current === "battle") {
        state.time += delta;
        const spec = TANKS[state.tank];
        const player = state.player;
        const throttle = Number(Boolean(keysRef.current.KeyW || keysRef.current.ArrowUp)) - Number(Boolean(keysRef.current.KeyS || keysRef.current.ArrowDown));
        const steering = Number(Boolean(keysRef.current.KeyD || keysRef.current.ArrowRight)) - Number(Boolean(keysRef.current.KeyA || keysRef.current.ArrowLeft));
        if (steering) player.angle = normalizeAngle(player.angle + steering * 0.032 * dt * (throttle < 0 ? -1 : 1));
        if (throttle) {
          const nextX = clamp(player.x + Math.cos(player.angle) * throttle * spec.speed * dt, 58, WORLD_WIDTH - 58);
          const nextY = clamp(player.y + Math.sin(player.angle) * throttle * spec.speed * dt, 80, WORLD_HEIGHT - 72);
          if (!isBlocked(nextX, player.y, 25, state.walls)) player.x = nextX;
          if (!isBlocked(player.x, nextY, 25, state.walls)) player.y = nextY;
        }
        player.turret = lerpAngle(player.turret, angleTo(player, aimRef.current), 0.24);
        player.reload = Math.max(0, player.reload - delta);
        player.hitFlash = Math.max(0, player.hitFlash - delta);
        if (firingRef.current && player.reload <= 0 && player.ammo > 0) {
          addShell(state, "player", player.x, player.y, player.turret, spec);
          player.ammo -= 1;
          player.reload = spec.reload;
          for (let i = 0; i < 4; i += 1) state.particles.push({ x: player.x + Math.cos(player.turret) * 42, y: player.y + Math.sin(player.turret) * 42, vx: Math.cos(player.turret) * (1.3 + i), vy: Math.sin(player.turret) * (1.3 + i), life: 180, maxLife: 180, color: i % 2 ? "#f4c466" : "#f5ead0", size: 5, smoke: i > 1 });
        }
        if (player.ammo === 0 && player.reload <= 0) { player.ammo = player.maxAmmo; player.reload = spec.reload * 0.7; }

        state.spawnTimer -= delta;
        const maxEnemies = Math.min(7, 3 + state.wave);
        if (state.spawnTimer <= 0 && state.enemies.length < maxEnemies && state.kills < MISSION_KILLS) { spawnEnemy(state); state.spawnTimer = Math.max(520, 1500 - state.wave * 110); }
        state.wave = Math.min(4, 1 + Math.floor(state.kills / 4));

        for (const enemy of state.enemies) {
          const enemySpec = ENEMY_SPECS[enemy.type];
          const targetAngle = angleTo(enemy, player);
          const gap = distance(enemy, player);
          enemy.turret = lerpAngle(enemy.turret, targetAngle, 0.08);
          enemy.hitFlash = Math.max(0, enemy.hitFlash - delta);
          enemy.fireCooldown -= delta;
          if (gap > 230) {
            const nextX = clamp(enemy.x + Math.cos(targetAngle) * enemy.speed * dt, 54, WORLD_WIDTH - 54);
            const nextY = clamp(enemy.y + Math.sin(targetAngle) * enemy.speed * dt, 76, WORLD_HEIGHT - 74);
            if (!isBlocked(nextX, enemy.y, enemySpec.radius, state.walls)) enemy.x = nextX;
            if (!isBlocked(enemy.x, nextY, enemySpec.radius, state.walls)) enemy.y = nextY;
            enemy.angle = lerpAngle(enemy.angle, targetAngle, 0.06);
          }
          if (enemy.fireCooldown <= 0 && gap < 900) { addShell(state, "enemy", enemy.x, enemy.y, enemy.turret, enemySpec); enemy.fireCooldown = enemySpec.reload + Math.random() * 500; }
        }

        for (const shell of state.shells) {
          shell.trail.push({ x: shell.x, y: shell.y });
          if (shell.trail.length > 6) shell.trail.shift();
          shell.x += shell.vx * dt;
          shell.y += shell.vy * dt;
          shell.life -= delta;
          if (isBlocked(shell.x, shell.y, 5, state.walls)) { shell.life = 0; addExplosion(state, shell.x, shell.y, "#c59b62", 0.45); }
          if (shell.owner === "player") {
            for (const enemy of state.enemies) {
              if (distance(shell, enemy) < ENEMY_SPECS[enemy.type].radius + 7) {
                shell.life = 0;
                const hit = resolveShellHit(shell, enemy, enemy.angle, ENEMY_SPECS[enemy.type].radius, ENEMY_SPECS[enemy.type].armorProfile);
                enemy.hp -= hit.damage;
                enemy.hitFlash = 120;
                state.hitNotice = { text: hitNoticeText(shell, hit), color: hit.penetrated ? "#f1d27a" : hit.shock ? "#d3b878" : "#a7a98b", until: state.time + 1200 };
                addExplosion(state, shell.x, shell.y, hit.penetrated ? "#f1d27a" : "#9fa27f", hit.penetrated ? 0.45 : 0.25);
                if (enemy.hp <= 0) { state.kills += 1; state.score += enemy.type === "tiger" ? 400 : enemy.type === "panzer" ? 250 : 120; addExplosion(state, enemy.x, enemy.y, "#e0955d", enemy.type === "tiger" ? 1.3 : 0.9); }
                break;
              }
            }
          } else if (distance(shell, player) < 54) {
            shell.life = 0;
            const hit = resolveShellHit(shell, player, player.angle, 72, spec.armorProfile);
            player.hp = Math.max(0, player.hp - hit.damage);
            player.hitFlash = hit.penetrated ? 160 : 80;
            state.hitNotice = { text: hitNoticeText(shell, hit), color: hit.penetrated ? "#e0955d" : hit.shock ? "#c9b67b" : "#9ba184", until: state.time + 1200 };
            addExplosion(state, player.x, player.y, hit.penetrated ? "#e2a262" : "#9ba184", hit.penetrated ? 0.55 : 0.25);
          }
        }
        state.shells = state.shells.filter((shell) => shell.life > 0 && shell.x > -30 && shell.x < WORLD_WIDTH + 30 && shell.y > -30 && shell.y < WORLD_HEIGHT + 30);
        state.enemies = state.enemies.filter((enemy) => enemy.hp > 0);
        for (const particle of state.particles) { particle.x += particle.vx * dt; particle.y += particle.vy * dt; particle.vx *= 0.97; particle.vy *= 0.97; particle.life -= delta; }
        state.particles = state.particles.filter((particle) => particle.life > 0);
        if (state.hitNotice && state.time > state.hitNotice.until) state.hitNotice = null;
        state.shake *= 0.88;
        if (state.kills >= MISSION_KILLS) { phaseRef.current = "victory"; setPhase("victory"); }
        else if (player.hp <= 0) { phaseRef.current = "defeat"; setPhase("defeat"); }
        if (now - lastUiSync > 110) { setStats({ hp: Math.ceil(player.hp), maxHp: player.maxHp, ammo: player.ammo, maxAmmo: player.maxAmmo, kills: state.kills, score: state.score, wave: state.wave }); lastUiSync = now; }
      }

      const camera = getCamera();
      const shakeX = phaseRef.current === "battle" ? (Math.random() - 0.5) * state.shake : 0;
      const shakeY = phaseRef.current === "battle" ? (Math.random() - 0.5) * state.shake : 0;
      ctx.setTransform(viewport.dpr * viewport.scale, 0, 0, viewport.dpr * viewport.scale, viewport.dpr * (viewport.x - camera.x * viewport.scale + shakeX), viewport.dpr * (viewport.y - camera.y * viewport.scale + shakeY));
      ctx.clearRect(camera.x, camera.y, VIEW_WIDTH, VIEW_HEIGHT);
      drawMap(ctx, state, state.time);
      for (const enemy of state.enemies) {
        const enemySpec = ENEMY_SPECS[enemy.type];
        const enemyRadius = Math.max(45, enemySpec.radius * 1.55);
        drawTank(ctx, enemy.x, enemy.y, enemy.angle, enemy.turret, enemySpec, enemyRadius, enemy.hitFlash, true, enemyImagesRef.current[enemy.type]);
        ctx.fillStyle = "rgba(24, 30, 21, .68)";
        ctx.fillRect(enemy.x - enemyRadius, enemy.y - enemyRadius - 13, enemyRadius * 2, 4);
        ctx.fillStyle = "#c9785c";
        ctx.fillRect(enemy.x - enemyRadius, enemy.y - enemyRadius - 13, enemyRadius * 2 * clamp(enemy.hp / enemy.maxHp, 0, 1), 4);
      }
      drawTank(ctx, state.player.x, state.player.y, state.player.angle, state.player.turret, TANKS[state.tank], 82, state.player.hitFlash, false, tankImagesRef.current[state.tank]);
      for (const shell of state.shells) drawShell(ctx, shell);
      drawParticles(ctx, state.particles);
      drawHitNotice(ctx, state, camera);
      if (phaseRef.current === "battle") drawCrosshair(ctx, aimRef.current.x, aimRef.current.y);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerdown", handlePointerDown);
      canvas.removeEventListener("pointerup", handlePointerUp);
      canvas.removeEventListener("pointercancel", handlePointerUp);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [togglePause]);

  const currentTank = TANKS[selectedTank];
  const healthPercent = clamp(stats.hp / stats.maxHp, 0, 1) * 100;
  const reloadPercent = stats.ammo === stats.maxAmmo ? 100 : 34;

  return (
    <main className="game-shell">
      <section className="game-stage" aria-label="钢铁前线 1944 坦克大战">
        <canvas ref={canvasRef} className="game-canvas" aria-label="二战坦克战场" />
        {phase === "briefing" && (
          <div className="briefing-screen">
            <header className="top-rail"><div className="brand-lockup"><span className="brand-mark">✦</span><span>ARMOR FRONT</span><small>TANK COMMAND / 1944</small></div><div className="network-status"><i /> TANK LINKED <span>·</span> 06:45 ZULU</div></header>
            <div className="briefing-content">
              <div className="briefing-copy"><p className="eyebrow">ARMORED COMPANY · NORMANDY 1944</p><h1>坦克大战<em>ARMOR BATTLE</em></h1><p className="mission-copy">你驾驶一辆二战主战坦克进入近距离交战区。车体负责推进和转向，炮塔独立瞄准；每一发炮弹都要考虑口径、距离和装甲角度。</p><div className="mission-order"><span>TANK COMMAND</span><strong>清除敌军装甲，守住村口</strong><small>APCBC 穿深模拟　/　局部战场　/　敌军装甲纵队</small></div><button className="deploy-button" onClick={beginBattle}><span>进入坦克战</span><b>→</b></button><div className="control-note"><span>W/S 前进后退 · A/D 转向</span><span>指针转炮塔 · 按住开炮</span></div></div>
              <div className="hangar-panel"><div className="panel-heading"><span>选择你的坦克</span><b>装甲单位 / 03</b></div><div className="tank-list">{(Object.values(TANKS) as TankSpec[]).map((tank) => <button key={tank.id} className={`tank-card ${selectedTank === tank.id ? "selected" : ""}`} onClick={() => setSelectedTank(tank.id)} aria-pressed={selectedTank === tank.id}><div className="tank-card-visual" style={{ ["--tank-color" as string]: tank.color, ["--tank-accent" as string]: tank.accent }}><TankGlyph tank={tank.id} /></div><div className="tank-card-text"><span>{tank.faction}</span><strong>{tank.name}</strong><small>{tank.role} · {tank.blurb}</small></div><div className="tank-card-status"><i /> READY</div></button>)}</div><div className="spec-sheet"><div className="spec-sheet-title"><span>车体参数 // {currentTank.shortName}</span><strong>{currentTank.role}</strong></div><div className="spec-bars"><SpecBar label="装甲" value={currentTank.hp / 1.7} /><SpecBar label="机动" value={currentTank.speed / 4 * 100} /><SpecBar label="火力" value={currentTank.damage / 0.55} /></div><div className="ballistics-note">{currentTank.gunCaliber}mm {currentTank.shellType} · 100m 穿深 {currentTank.penetration.at100}mm · 前装甲 {currentTank.armorProfile.front}mm / 侧装甲 {currentTank.armorProfile.side}mm</div></div></div>
            </div>
            <footer className="briefing-footer"><span>ALLIED ARMOR DIVISION · RADIO CHANNEL 07</span><span>v1.1 // 真实二战坦克 · 装甲战训练</span></footer>
          </div>
        )}
        {(phase === "battle" || phase === "paused" || phase === "victory" || phase === "defeat") && <div className="battle-ui"><div className="battle-topbar"><div className="battle-title"><span>ARMOR BATTLE</span><strong>NORMANDY · TANK VIEW</strong></div><div className="mission-progress"><span>ENEMY ARMOR / CLEAR THE ROAD</span><div><i style={{ width: `${(stats.kills / MISSION_KILLS) * 100}%` }} /></div><b>{String(stats.kills).padStart(2, "0")} / {MISSION_KILLS}</b></div><button className="pause-button" onClick={togglePause} aria-label="暂停或继续">{phase === "paused" ? "▶" : "Ⅱ"}</button></div><div className="battle-corner battle-corner-left"><span className="corner-label">WAVE {String(stats.wave).padStart(2, "0")}</span><strong>{currentTank.shortName}</strong><small>HULL / TURRET / TRACKS</small></div><div className="battle-corner battle-corner-right"><span>COMBAT RANGE</span><strong>近距离</strong><small>APCBC · {currentTank.gunCaliber}MM</small></div><div className="battle-hud"><div className="hud-tank-id"><span className="hud-tag">COMMAND TANK</span><strong>{currentTank.name}</strong><small>{currentTank.faction} · 车体与炮塔独立控制</small></div><div className="hud-readout"><div className="health-readout"><span>HULL ARMOR</span><strong>{String(stats.hp).padStart(3, "0")} <small>/ {stats.maxHp}</small></strong><div className="health-bar"><i style={{ width: `${healthPercent}%` }} /></div></div><div className="ammo-readout"><span>MAIN GUN · AP</span><strong>{String(stats.ammo).padStart(2, "0")} <small>/ {stats.maxAmmo}</small></strong><div className="reload-bar"><i style={{ width: `${reloadPercent}%` }} /></div></div></div><div className="hud-score"><span>ARMOR KILLS</span><strong>{String(stats.kills).padStart(2, "0")}</strong><small>WAVE <b>{stats.wave}</b> · SCORE {stats.score}</small></div></div><div className="battle-instruction">W/S <span>MOVE</span> · A/D <span>STEER HULL</span><i /> POINTER <span>TURRET AIM + FIRE</span></div></div>}
        {phase === "paused" && <Overlay title="战斗暂停" subtitle="RADIO SILENCE / PAUSED"><button className="overlay-button" onClick={togglePause}>继续战斗 <b>→</b></button></Overlay>}
        {phase === "victory" && <Overlay title="装甲线守住了" subtitle="TANK BATTLE WON"><p className="result-line">你的坦克排击毁了 {MISSION_KILLS} 辆敌军装甲车。</p><div className="result-stats"><span><b>{stats.score}</b> SCORE</span><span><b>{stats.kills}</b> ARMOR KILLS</span><span><b>06:45</b> ZULU</span></div><button className="overlay-button" onClick={beginBattle}>再次出击 <b>→</b></button></Overlay>}
        {phase === "defeat" && <Overlay title="坦克失去战斗力" subtitle="HULL DISABLED"><p className="result-line">你的车体装甲被击穿了。重新选择坦克，调整角度，再进入战区。</p><div className="result-stats"><span><b>{stats.score}</b> SCORE</span><span><b>{stats.kills}</b> ARMOR KILLS</span></div><button className="overlay-button" onClick={beginBattle}>重新部署 <b>→</b></button></Overlay>}
      </section>
    </main>
  );
}

function TankGlyph({ tank }: { tank: TankId }) {
  return <img src={TANK_IMAGE_URLS[tank]} alt={TANKS[tank].name} aria-hidden="true" />;
}

function SpecBar({ label, value }: { label: string; value: number }) {
  return <div className="spec-bar"><span>{label}</span><div><i style={{ width: `${clamp(value, 0, 100)}%` }} /></div></div>;
}

function Overlay({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return <div className="result-overlay"><div className="result-card"><span className="result-kicker">{subtitle}</span><h2>{title}</h2>{children}</div></div>;
}
