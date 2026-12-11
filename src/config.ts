// Layout and tuning. Indonesia drives on the left:
// top lanes flow east (→), bottom lanes flow west (←), median in between.

export const W = 1280;
export const H = 720;
export const FONT = '"Pixelify Sans", monospace';

export const ROAD_TOP = 190;
export const ROAD_BOTTOM = 510;
export const MEDIAN_TOP = 310;
export const MEDIAN_BOTTOM = 390;
export const MEDIAN_Y = 350;
export const GAP_LEFT = 540;
export const GAP_RIGHT = 740;

/** Where Pak Ogah stands, in the middle of the U-turn gap. */
export const OGAH_X = 640;

/** Front bumper stop positions when a side is held. */
export const STOP_TOP_X = 530; // eastbound cars stop before this x
export const STOP_BOTTOM_X = 760; // westbound cars stop after this x

export const SHIFT_SECONDS = 120; // 16:00 → 18:00 rush hour
export const ACCEL = 140; // px/s²
export const BRAKE = 260; // px/s², comfortable braking
export const MIN_GAP = 10; // px between bumpers
export const TURN_SPEED = 70;
export const EXIT_SPEED = 115;
export const ANGRY_DRAIN = 0.45; // reputation per second per angry driver
export const CRASH_PENALTY = 22;
export const NEKAT_PENALTY = 6;

export type Side = 'top' | 'bottom';
export type SlotName = 'left' | 'right';

export interface LaneDef {
  id: string;
  y: number;
  dir: 1 | -1;
  side: Side;
  inner: boolean;
}

export const LANES: Record<string, LaneDef> = {
  E_OUT: { id: 'E_OUT', y: 220, dir: 1, side: 'top', inner: false },
  E_IN: { id: 'E_IN', y: 280, dir: 1, side: 'top', inner: true },
  W_IN: { id: 'W_IN', y: 420, dir: -1, side: 'bottom', inner: true },
  W_OUT: { id: 'W_OUT', y: 480, dir: -1, side: 'bottom', inner: false },
};

export const LANES_BY_SIDE: Record<Side, { inner: LaneDef; outer: LaneDef }> = {
  top: { inner: LANES.E_IN, outer: LANES.E_OUT },
  bottom: { inner: LANES.W_IN, outer: LANES.W_OUT },
};

/** Quarter-circle path. Angles always increase from a0 to a1 (clockwise on screen). */
export interface Arc {
  cx: number;
  cy: number;
  r: number;
  a0: number;
  a1: number;
}

export interface TurnDef {
  origin: Side; // side the U-turning car comes from
  fromLane: LaneDef;
  turnX: number; // vehicle centre x where it leaves the lane
  slot: SlotName;
  slotX: number;
  enter: Arc;
  exit: Arc;
  toLane: LaneDef;
  clearSide: Side; // side whose median lane must be closed so the exit is safe
  key: string;
}

const P = Math.PI;

export const TURNS: Record<Side, TurnDef> = {
  // Eastbound car turns right into the gap, waits in the right slot, exits into the westbound median lane.
  top: {
    origin: 'top',
    fromLane: LANES.E_IN,
    turnX: 630,
    slot: 'right',
    slotX: 700,
    enter: { cx: 630, cy: MEDIAN_Y, r: 70, a0: -P / 2, a1: 0 },
    exit: { cx: 630, cy: MEDIAN_Y, r: 70, a0: 0, a1: P / 2 },
    toLane: LANES.W_IN,
    clearSide: 'bottom',
    key: 'D',
  },
  // Westbound car turns right into the gap, waits in the left slot, exits into the eastbound median lane.
  bottom: {
    origin: 'bottom',
    fromLane: LANES.W_IN,
    turnX: 650,
    slot: 'left',
    slotX: 580,
    enter: { cx: 650, cy: MEDIAN_Y, r: 70, a0: P / 2, a1: P },
    exit: { cx: 650, cy: MEDIAN_Y, r: 70, a0: P, a1: P * 1.5 },
    toLane: LANES.E_IN,
    clearSide: 'top',
    key: 'A',
  },
};

export const arcLen = (a: Arc) => a.r * (a.a1 - a.a0);

export function arcPoint(a: Arc, t: number) {
  const ang = a.a0 + Math.min(t, arcLen(a)) / a.r;
  return { x: a.cx + a.r * Math.cos(ang), y: a.cy + a.r * Math.sin(ang), heading: ang + P / 2 };
}

export const rupiah = (n: number) => 'Rp ' + Math.round(n).toLocaleString('id-ID');

/** Best score in this browser. Storage can be blocked (sandboxed frames), so never throw. */
export function loadBest(): number {
  try {
    return Number(localStorage.getItem('pakogah.best') ?? 0) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(n: number) {
  try {
    localStorage.setItem('pakogah.best', String(n));
  } catch {
    /* ignore */
  }
}
