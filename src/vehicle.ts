import Phaser from 'phaser';
import type { Arc, LaneDef, TurnDef } from './config';
import { ANGKOT_COLORS, CAR_COLORS, RIDERS, TRUCK_CABS } from './textures';

export type VState = 'lane' | 'enter' | 'wait' | 'exit' | 'crash';

export interface Spec {
  kind: string;
  len: number;
  wid: number;
  speed: [number, number];
  pays: boolean; // motorbikes never tip
  weight: number;
  tex: string[];
  turnChance: number; // multiplier on the base U-turn probability
}

const keys = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}_${i}`);

export const SPECS: Spec[] = [
  { kind: 'motor', len: 28, wid: 12, speed: [150, 190], pays: false, weight: 34, tex: keys('motor', RIDERS.length), turnChance: 1 },
  { kind: 'car', len: 50, wid: 26, speed: [120, 160], pays: true, weight: 28, tex: keys('car', CAR_COLORS.length), turnChance: 1 },
  { kind: 'taxi', len: 50, wid: 26, speed: [125, 155], pays: true, weight: 8, tex: ['taxi_0'], turnChance: 1.2 },
  { kind: 'angkot', len: 56, wid: 28, speed: [100, 130], pays: true, weight: 12, tex: keys('angkot', ANGKOT_COLORS.length), turnChance: 1 },
  { kind: 'bajaj', len: 30, wid: 20, speed: [85, 105], pays: true, weight: 6, tex: ['bajaj_0'], turnChance: 1 },
  { kind: 'truck', len: 82, wid: 32, speed: [75, 95], pays: true, weight: 8, tex: keys('truck', TRUCK_CABS.length), turnChance: 0.5 },
  { kind: 'sedan', len: 58, wid: 27, speed: [130, 160], pays: true, weight: 4, tex: ['sedan_0'], turnChance: 1 },
];

const TOTAL_WEIGHT = SPECS.reduce((s, x) => s + x.weight, 0);

export const randRange = (a: number, b: number) => a + Math.random() * (b - a);

export function pickSpec(): Spec {
  let r = Math.random() * TOTAL_WEIGHT;
  for (const s of SPECS) {
    r -= s.weight;
    if (r <= 0) return s;
  }
  return SPECS[0];
}

export class Vehicle {
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  x: number;
  y: number;
  heading: number;
  v: number;
  v0: number;
  state: VState = 'lane';
  lane: LaneDef | null;
  turner: boolean;
  turn: TurnDef | null = null;
  arc: Arc | null = null;
  t = 0;
  committed = false;
  patienceMax: number;
  patience: number;
  angry = false;
  nekat = false;
  slotReleased = false;
  crashTimer = 0;
  honkCd = 0;

  constructor(scene: Phaser.Scene, public spec: Spec, lane: LaneDef, turner: boolean, x: number) {
    const tex = spec.tex[Math.floor(Math.random() * spec.tex.length)];
    this.shadow = scene.add.image(0, 0, tex).setTintFill(0x000000).setAlpha(0.28).setDepth(1);
    this.sprite = scene.add.image(0, 0, tex).setDepth(2);
    this.lane = lane;
    this.turner = turner;
    this.x = x;
    this.y = lane.y;
    this.heading = lane.dir === 1 ? 0 : Math.PI;
    this.v0 = randRange(spec.speed[0], spec.speed[1]);
    this.v = this.v0;
    this.patienceMax = randRange(8, 13);
    this.patience = this.patienceMax;
  }

  get half() {
    return this.spec.len / 2;
  }

  sync() {
    this.sprite.setPosition(this.x, this.y).setRotation(this.heading);
    this.shadow.setPosition(this.x + 3, this.y + 5).setRotation(this.heading);
  }

  destroy() {
    this.sprite.destroy();
    this.shadow.destroy();
  }
}

/** Oriented-box overlap (separating axis test) with slightly forgiving hitboxes. */
export function overlaps(a: Vehicle, b: Vehicle): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const reach = a.half + b.half;
  if (dx * dx + dy * dy > reach * reach) return false;
  const boxes = [a, b].map((v) => ({
    ax: Math.cos(v.heading),
    ay: Math.sin(v.heading),
    hl: v.half * 0.9,
    hw: (v.spec.wid / 2) * 0.85,
  }));
  for (const o of boxes) {
    for (const [ux, uy] of [
      [o.ax, o.ay],
      [-o.ay, o.ax],
    ]) {
      let r = 0;
      for (const p of boxes) {
        r += p.hl * Math.abs(ux * p.ax + uy * p.ay) + p.hw * Math.abs(-ux * p.ay + uy * p.ax);
      }
      if (Math.abs(dx * ux + dy * uy) > r) return false;
    }
  }
  return true;
}
