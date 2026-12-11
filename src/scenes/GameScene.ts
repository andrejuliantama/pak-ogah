import Phaser from 'phaser';
import { sfx } from '../audio';
import { music } from '../music';
import {
  ACCEL,
  ANGRY_DRAIN,
  BRAKE,
  CRASH_PENALTY,
  EXIT_SPEED,
  FONT,
  H,
  LANES_BY_SIDE,
  MEDIAN_BOTTOM,
  MEDIAN_TOP,
  MEDIAN_Y,
  MIN_GAP,
  NEKAT_PENALTY,
  OGAH_X,
  ROAD_BOTTOM,
  ROAD_TOP,
  SHIFT_SECONDS,
  STOP_BOTTOM_X,
  STOP_TOP_X,
  TURNS,
  TURN_SPEED,
  W,
  arcLen,
  arcPoint,
  loadBest,
  rupiah,
  saveBest,
  type Side,
  type SlotName,
  type TurnDef,
} from '../config';
import { Vehicle, overlaps, pickSpec, randRange } from '../vehicle';
import { drawWorld } from '../world';

// Driver and Pak Ogah lines stay in Indonesian; the interface is in English.
const THANKS = ['Makasih, Pak!', 'Mantap, Pak!', 'Nuhun, Pak!', 'Buat kopi, Pak.', 'Suwun!', 'Sip, Pak!'];
const MOTOR_THANKS = ['Makasih, Bang!', 'Nuhun!', 'Suwun, Pak!', 'Mantap!'];
const CAR_TIPS = [500, 1000, 2000]; // random for now
const HELPER_CALLS = ['Stop dulu, Bang!', 'Tahan, tahan!', 'Sabar, Bos!', 'Pelan, pelan!'];
const ANGRY = ['TIIN TIIN!', 'Woy, jalan!', 'Buruan, Pak!', 'Lama banget!'];
const NEKAT = ['Lama amat!', 'Ah, nekat aja!', 'Kelamaan, Pak!'];
const GO_CALLS = ['Terus, terus!', 'Yak, maju!', 'Ayo, ayo!'];
const CRASH = ['WADUH!', 'ASTAGA!', 'ADUH!'];

const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const SIDES: Side[] = ['top', 'bottom'];
const SLOT_TURN: Record<SlotName, TurnDef> = { left: TURNS.bottom, right: TURNS.top };

// Pak Ogah's helpers: one waits on the median next to each stop line and walks
// into the median lane to close it for the U-turn, baton raised toward the traffic.
const HELPER_SCALE = 1.1;
const HELPER_SPOTS: Record<Side, { idle: [number, number]; post: [number, number]; arm: number; up: number; rest: number }> = {
  top: { idle: [520, 352], post: [STOP_TOP_X + 14, 296], arm: -7.7, up: 118, rest: 10 },
  bottom: { idle: [760, 352], post: [STOP_BOTTOM_X - 14, 436], arm: 7.7, up: -118, rest: -10 },
};

interface Helper {
  box: Phaser.GameObjects.Container;
  arm: Phaser.GameObjects.Image;
}

export class GameScene extends Phaser.Scene {
  private vehicles: Vehicle[] = [];
  private stopped: Record<Side, boolean> = { top: false, bottom: false };
  private slots: Record<SlotName, Vehicle | null> = { left: null, right: null };
  private spawnTimer: Record<Side, number> = { top: 0, bottom: 0 };
  private elapsed = 0;
  private cash = 0;
  private rep = 100;
  private served = 0;
  private crashes = 0;
  private over = false;
  private paused = false;

  private fx!: Phaser.GameObjects.Graphics;
  private hudG!: Phaser.GameObjects.Graphics;
  private ogah!: Phaser.GameObjects.Image;
  private arms!: Record<'l' | 'r', Phaser.GameObjects.Image>;
  private waving: Record<'l' | 'r', boolean> = { l: false, r: false };
  private txt!: Record<string, Phaser.GameObjects.Text>;
  private keycaps!: Record<SlotName, Phaser.GameObjects.Text>;
  private pauseText!: Phaser.GameObjects.Text;
  private helpers!: Record<Side, Helper>;

  constructor() {
    super('game');
  }

  create() {
    // Phaser reuses this instance on restart, so reset everything here.
    this.vehicles = [];
    this.stopped = { top: false, bottom: false };
    this.slots = { left: null, right: null };
    this.spawnTimer = { top: 0.3, bottom: 1.1 };
    this.elapsed = 0;
    this.cash = 0;
    this.rep = 100;
    this.served = 0;
    this.crashes = 0;
    this.over = false;
    this.paused = false;
    this.waving = { l: false, r: false };

    drawWorld(this);
    this.fx = this.add.graphics().setDepth(4);

    const feetY = MEDIAN_Y + 24;
    this.add.ellipse(OGAH_X + 2, feetY, 34, 10, 0x000000, 0.3).setDepth(4);
    this.ogah = this.add.image(OGAH_X, feetY, 'ogah').setOrigin(0.5, 1).setScale(1.3).setDepth(6);
    const top = feetY - 50 * 1.3;
    const left = OGAH_X - 16 * 1.3;
    this.arms = {
      l: this.add.image(left + 8 * 1.3, top + 17 * 1.3, 'ogah_arm').setOrigin(0.5, 0.1).setScale(1.3).setDepth(7).setAngle(8),
      r: this.add.image(left + 24 * 1.3, top + 17 * 1.3, 'ogah_arm').setOrigin(0.5, 0.1).setScale(1.3).setDepth(7).setAngle(-8),
    };
    this.tweens.add({ targets: this.ogah, scaleY: 1.33, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    this.helpers = { top: this.makeHelper('top'), bottom: this.makeHelper('bottom') };

    this.buildHud();
    this.bindInput();
    music.start('game');
  }

  // ───────────────────────────── input ─────────────────────────────

  private bindInput() {
    const kb = this.input.keyboard!;
    const on = (keys: string[], fn: () => void) => keys.forEach((k) => kb.on(`keydown-${k}`, fn));
    on(['W', 'UP'], () => this.toggle('top'));
    on(['S', 'DOWN'], () => this.toggle('bottom'));
    on(['A', 'LEFT'], () => this.send('left'));
    on(['D', 'RIGHT'], () => this.send('right'));
    on(['P', 'ESC'], () => this.togglePause());
    on(['N'], () => this.toggleMusic());
    on(['ENTER'], () => this.over && this.scene.restart());
    on(['M'], () => this.over && this.scene.start('menu'));

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      sfx.unlock();
      if (this.over) return this.scene.restart();
      for (const slot of ['left', 'right'] as SlotName[]) {
        const sx = SLOT_TURN[slot].slotX;
        if (Math.abs(p.x - sx) < 34 && Math.abs(p.y - MEDIAN_Y) < 44) return this.send(slot);
      }
      if (p.y >= ROAD_TOP && p.y < MEDIAN_TOP) this.toggle('top');
      else if (p.y > MEDIAN_BOTTOM && p.y <= ROAD_BOTTOM) this.toggle('bottom');
    });

    this.events.once('shutdown', () => {
      kb.removeAllListeners();
      this.input.removeAllListeners('pointerdown');
    });
  }

  private toggle(side: Side) {
    if (this.over || this.paused) return;
    this.stopped[side] = !this.stopped[side];
    const arm = side === 'top' ? this.arms.l : this.arms.r;
    const key = side === 'top' ? 'l' : 'r';
    if (!this.waving[key]) {
      this.tweens.killTweensOf(arm);
      const up = side === 'top' ? 150 : -150;
      const down = side === 'top' ? 8 : -8;
      this.tweens.add({ targets: arm, angle: this.stopped[side] ? up : down, duration: 120 });
    }
    sfx.whistle();
    this.moveHelper(side, this.stopped[side]);
  }

  private makeHelper(side: Side): Helper {
    const spot = HELPER_SPOTS[side];
    const shadow = this.add.ellipse(1, 0, 24, 7, 0x000000, 0.3);
    const body = this.add.image(0, 0, 'helper').setOrigin(0.5, 1).setScale(HELPER_SCALE);
    const arm = this.add.image(spot.arm, -33, 'helper_arm').setOrigin(0.5, 0.08).setScale(HELPER_SCALE).setAngle(spot.rest);
    const box = this.add.container(spot.idle[0], spot.idle[1], [shadow, body, arm]).setDepth(6);
    return { box, arm };
  }

  private moveHelper(side: Side, hold: boolean) {
    const h = this.helpers[side];
    const spot = HELPER_SPOTS[side];
    const [x, y] = hold ? spot.post : spot.idle;
    this.tweens.killTweensOf([h.box, h.arm]);
    h.box.setAngle(0);
    // quick waddle while walking
    this.tweens.add({ targets: h.box, x, y, duration: 300, ease: 'Quad.out' });
    this.tweens.add({ targets: h.box, angle: { from: -7, to: 7 }, duration: 75, yoyo: true, repeat: 1, onComplete: () => h.box.setAngle(0) });
    if (hold) {
      this.tweens.add({
        targets: h.arm,
        angle: spot.up,
        duration: 160,
        onComplete: () => this.tweens.add({ targets: h.arm, angle: spot.up + Math.sign(spot.up) * 22, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.inOut' }),
      });
      if (Math.random() < 0.6) this.time.delayedCall(260, () => this.say(x, y - 54, pick(HELPER_CALLS), '#fff3c4'));
    } else {
      this.tweens.add({ targets: h.arm, angle: spot.rest, duration: 160 });
    }
  }

  private send(slot: SlotName) {
    if (this.over || this.paused) return;
    const v = this.slots[slot];
    if (!v || v.state !== 'wait') return;
    this.beginExit(v, false);
    sfx.whistle(true);
    this.say(OGAH_X, MEDIAN_Y - 40, pick(GO_CALLS), '#fff3c4');

    const key = slot === 'left' ? 'l' : 'r';
    const arm = this.arms[key];
    const sign = slot === 'left' ? 1 : -1;
    this.waving[key] = true;
    this.tweens.killTweensOf(arm);
    arm.setAngle(sign * 40);
    this.tweens.add({
      targets: arm,
      angle: sign * 110,
      duration: 140,
      yoyo: true,
      repeat: 3,
      onComplete: () => {
        this.waving[key] = false;
        const side: Side = slot === 'left' ? 'top' : 'bottom';
        arm.setAngle(this.stopped[side] ? sign * 150 : sign * 8);
      },
    });
  }

  private toggleMusic() {
    const muted = music.toggleMute();
    this.say(W / 2, 80, muted ? 'Music off' : 'Music on', '#ffffff', 16);
  }

  private togglePause() {
    if (this.over) return;
    this.paused = !this.paused;
    this.pauseText.setVisible(this.paused);
    music.setPaused(this.paused);
    if (this.paused) this.tweens.pauseAll();
    else this.tweens.resumeAll();
  }

  // ───────────────────────────── simulation ─────────────────────────────

  update(_time: number, deltaMs: number) {
    if (this.over || this.paused) {
      this.drawFx();
      return;
    }
    const dt = Math.min(deltaMs / 1000, 0.05);
    this.elapsed += dt;
    const prog = Math.min(1, this.elapsed / SHIFT_SECONDS);
    music.setIntensity(prog);

    for (const side of SIDES) {
      this.spawnTimer[side] -= dt;
      if (this.spawnTimer[side] <= 0) {
        this.trySpawn(side, prog);
        this.spawnTimer[side] = Phaser.Math.Linear(2.1, 1.2, prog) * randRange(0.6, 1.4);
      }
    }

    let angryCount = 0;
    for (const v of [...this.vehicles]) {
      switch (v.state) {
        case 'lane':
          this.updateLane(v, dt);
          if (v.angry && v.v < 8) angryCount++;
          break;
        case 'enter':
          this.updateEnter(v, dt, prog);
          break;
        case 'wait':
          this.updateWait(v, dt);
          break;
        case 'exit':
          this.updateExit(v, dt);
          break;
        case 'crash':
          this.updateCrash(v, dt);
          break;
      }
    }
    for (const v of this.vehicles) v.sync();

    this.detectCrashes();
    this.rep = Math.max(0, this.rep - angryCount * ANGRY_DRAIN * dt);

    this.drawFx();
    this.updateHud();

    if (this.rep <= 0) this.endShift(true);
    else if (this.elapsed >= SHIFT_SECONDS) this.endShift(false);
  }

  private trySpawn(side: Side, prog: number) {
    const spec = pickSpec();
    const lanes = LANES_BY_SIDE[side];
    const turner = Math.random() < Phaser.Math.Linear(0.22, 0.34, prog) * spec.turnChance;
    const lane = turner ? lanes.inner : Math.random() < 0.55 ? lanes.outer : lanes.inner;
    const x = lane.dir === 1 ? -spec.len : W + spec.len;
    const blocked = this.vehicles.some(
      (o) => o.state === 'lane' && o.lane === lane && Math.abs(o.x - x) < o.half + spec.len / 2 + 30,
    );
    if (blocked) return;
    const v = new Vehicle(this, spec, lane, turner, x);
    v.sync();
    this.vehicles.push(v);
  }

  private updateLane(v: Vehicle, dt: number) {
    const L = v.lane!;
    const dir = L.dir;
    let gap = Infinity;

    // Things ahead in this lane: cars, cars just turning out of it, wrecks.
    for (const o of this.vehicles) {
      if (o === v) continue;
      const inLane =
        (o.state === 'lane' && o.lane === L) ||
        (o.state === 'enter' && o.turn?.fromLane === L) ||
        (o.state === 'crash' && Math.abs(o.y - L.y) < 30);
      if (!inLane) continue;
      const d = (o.x - v.x) * dir;
      if (d <= 0) continue;
      gap = Math.min(gap, d - o.half - v.half);
    }

    // Pak Ogah holding this side: stop at the line if we still can.
    const stopX = L.side === 'top' ? STOP_TOP_X : STOP_BOTTOM_X;
    const front = v.x + dir * v.half;
    const toLine = (stopX - front) * dir;
    const turn = v.turner ? TURNS[L.side] : null;
    let slotBusy = false;
    if (turn) {
      // Claim the waiting slot before the stop line, so a turner never queues
      // inside the U-turn area where the other slot's car exits.
      if (this.slots[turn.slot] === null && toLine <= (v.v * v.v) / (2 * BRAKE) + 30) this.slots[turn.slot] = v;
      slotBusy = this.slots[turn.slot] !== null && this.slots[turn.slot] !== v;
    }
    // Only the median (inner) lane closes for the U-turn; the outer lane keeps flowing.
    if ((this.stopped[L.side] && L.inner) || slotBusy) {
      if (v.committed || (toLine > -4 && toLine >= (v.v * v.v) / (2 * BRAKE) - 6)) {
        v.committed = true;
        gap = Math.min(gap, toLine + MIN_GAP);
      }
    } else {
      v.committed = false;
    }

    let vmax = v.v0;
    if (turn) {
      const toTurn = (turn.turnX - v.x) * dir;
      if (slotBusy) {
        gap = Math.min(gap, toTurn + MIN_GAP);
      } else {
        vmax = Math.min(vmax, Math.sqrt(TURN_SPEED * TURN_SPEED + 2 * BRAKE * Math.max(0, toTurn)));
        if (toTurn <= 0) {
          this.beginEnter(v, turn, -toTurn);
          return;
        }
      }
    }

    const vSafe = Math.sqrt(Math.max(0, 2 * BRAKE * (gap - MIN_GAP)));
    const target = Math.min(vmax, vSafe);
    v.v = target > v.v ? Math.min(target, v.v + ACCEL * dt) : target;
    v.x += dir * v.v * dt;
    v.y = L.y;
    v.heading = dir === 1 ? 0 : Math.PI;

    // Patience while stuck.
    if (v.v < 8) {
      v.patience -= dt;
      if (v.patience <= 0 && !v.angry) {
        v.angry = true;
        sfx.honk(v.spec.kind);
        this.say(v.x, v.y - 18, pick(ANGRY), '#ffd0d0');
        v.honkCd = randRange(2, 4);
      }
      if (v.angry) {
        v.honkCd -= dt;
        if (v.honkCd <= 0) {
          sfx.honk(v.spec.kind);
          v.honkCd = randRange(2.5, 5);
        }
      }
    } else {
      v.patience = Math.min(v.patienceMax, v.patience + dt * 2);
      if (v.patience > v.patienceMax * 0.3) v.angry = false;
    }

    if ((dir === 1 && v.x > W + 100) || (dir === -1 && v.x < -100)) this.remove(v);
  }

  private beginEnter(v: Vehicle, turn: TurnDef, overshoot: number) {
    v.state = 'enter';
    v.turn = turn;
    v.arc = turn.enter;
    v.t = overshoot;
    v.angry = false;
    this.slots[turn.slot] = v;
  }

  private moveOnArc(v: Vehicle) {
    const p = arcPoint(v.arc!, v.t);
    v.x = p.x;
    v.y = p.y;
    v.heading = p.heading;
  }

  private updateEnter(v: Vehicle, dt: number, prog: number) {
    const len = arcLen(v.arc!);
    const target = Math.min(TURN_SPEED, Math.sqrt(2 * BRAKE * Math.max(0, len - v.t)) + 4);
    v.v = target > v.v ? Math.min(target, v.v + ACCEL * dt) : target;
    v.t += v.v * dt;
    this.moveOnArc(v);
    if (v.t >= len) {
      v.state = 'wait';
      v.v = 0;
      v.patienceMax = randRange(10, 16) * Phaser.Math.Linear(1, 0.65, prog);
      v.patience = v.patienceMax;
      if (Math.random() < 0.35) this.say(v.x, v.y - 30, pick(['Puter, Pak!', 'Bantu, Pak!', 'Pak, puter balik!']), '#ffffff');
    }
  }

  private updateWait(v: Vehicle, dt: number) {
    v.patience -= dt;
    if (!v.angry && v.patience < v.patienceMax * 0.35) {
      v.angry = true;
      sfx.honk(v.spec.kind);
      this.say(v.x, v.y - 30, pick(['TIIN!', 'Pak, buruan!', 'Ayo, Pak!']), '#ffd0d0');
    }
    if (v.patience <= 0) {
      // Driver gives up on Pak Ogah and goes anyway.
      this.say(v.x, v.y - 30, pick(NEKAT), '#ffd0d0');
      sfx.honk(v.spec.kind);
      sfx.bad();
      this.rep = Math.max(0, this.rep - NEKAT_PENALTY);
      this.beginExit(v, true);
    }
  }

  private beginExit(v: Vehicle, nekat: boolean) {
    v.state = 'exit';
    v.arc = v.turn!.exit;
    v.t = 0;
    v.v = nekat ? 40 : 0;
    v.nekat = nekat;
    v.slotReleased = false;
  }

  private updateExit(v: Vehicle, dt: number) {
    const turn = v.turn!;
    const len = arcLen(v.arc!);
    v.v = Math.min(EXIT_SPEED, v.v + ACCEL * dt);
    v.t += v.v * dt;
    this.moveOnArc(v);
    if (!v.slotReleased && v.t > len * 0.5) {
      if (this.slots[turn.slot] === v) this.slots[turn.slot] = null;
      v.slotReleased = true;
    }
    if (v.t >= len) {
      v.state = 'lane';
      v.lane = turn.toLane;
      v.turner = false;
      v.committed = false;
      v.v0 = Math.max(v.v0, EXIT_SPEED);
      if (!v.nekat) this.payTip(v);
    }
  }

  private payTip(v: Vehicle) {
    this.served++;
    this.rep = Math.min(100, this.rep + 3);
    const tip = v.spec.pays ? pick(CAR_TIPS) : 0;
    this.cash += tip;
    if (tip > 0) sfx.coin();
    this.say(v.x, v.y - 20, pick(v.spec.pays ? THANKS : MOTOR_THANKS), '#ffffff');
    const pop = this.add
      .text(v.x, v.y - 40, '+' + rupiah(tip), { fontFamily: FONT, fontSize: '20px', color: tip > 0 ? '#ffe066' : '#b8bcc4' })
      .setStroke(tip > 0 ? '#3a2a00' : '#202228', 5)
      .setOrigin(0.5)
      .setDepth(9);
    this.tweens.add({ targets: pop, y: pop.y - 40, alpha: 0, duration: 1300, ease: 'Cubic.out', onComplete: () => pop.destroy() });
  }

  private updateCrash(v: Vehicle, dt: number) {
    v.crashTimer -= dt;
    if (v.crashTimer < 0.6) {
      const a = Math.max(0, v.crashTimer / 0.6);
      v.sprite.setAlpha(a);
      v.shadow.setAlpha(0.28 * a);
    }
    if (v.crashTimer <= 0) this.remove(v);
  }

  private detectCrashes() {
    const vs = this.vehicles;
    for (let i = 0; i < vs.length; i++) {
      for (let j = i + 1; j < vs.length; j++) {
        const a = vs[i];
        const b = vs[j];
        if (a.state === 'crash' && b.state === 'crash') continue;
        if (a.state === 'lane' && b.state === 'lane' && a.lane === b.lane) continue;
        if (!overlaps(a, b)) continue;
        this.crash(a, b);
      }
    }
  }

  private crash(a: Vehicle, b: Vehicle) {
    for (const v of [a, b]) {
      if (v.state === 'crash') continue;
      v.state = 'crash';
      v.v = 0;
      v.crashTimer = 2.6;
      v.sprite.setTint(0xff9a9a);
      this.tweens.add({ targets: v, heading: v.heading + randRange(-0.6, 0.6), duration: 250, ease: 'Cubic.out' });
    }
    this.crashes++;
    this.rep = Math.max(0, this.rep - CRASH_PENALTY);
    sfx.crash();
    this.cameras.main.shake(260, 0.012);
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    this.say(mx, my - 24, pick(CRASH), '#ff6b6b', 22);
    for (let k = 0; k < 14; k++) {
      const p = this.add
        .image(mx, my, 'px')
        .setTint(pick([a.sprite.tintTopLeft, 0x222222, 0xdddddd, 0xffcc33]))
        .setScale(randRange(0.8, 2))
        .setDepth(8);
      this.tweens.add({
        targets: p,
        x: mx + randRange(-60, 60),
        y: my + randRange(-60, 60),
        angle: randRange(-360, 360),
        alpha: 0,
        duration: randRange(500, 900),
        ease: 'Cubic.out',
        onComplete: () => p.destroy(),
      });
    }
  }

  /** Green light: the lanes this exit crosses are held and nothing is still rolling through. */
  private exitClear(turn: TurnDef): boolean {
    if (!this.stopped[turn.clearSide]) return false;
    const [x0, x1] = turn.clearSide === 'top' ? [550, 700] : [580, 730];
    const lane = LANES_BY_SIDE[turn.clearSide].inner;
    return !this.vehicles.some((o) => {
      if (o.state === 'enter') return o.turn!.origin === turn.clearSide;
      if (o.state !== 'lane' || o.lane !== lane) return false;
      // Work in "distance travelled" coordinates so both directions read the same.
      const dir = o.lane!.dir;
      const [zs, ze] = dir === 1 ? [x0, x1] : [-x1, -x0];
      const p = o.x * dir;
      if (p - o.half > ze) return false; // already through
      if (p + o.half > zs) return true; // inside the crossing
      // Still approaching: only a problem if it couldn't stop at the line.
      return !o.committed && o.v > 5 && zs - (p + o.half) < 220;
    });
  }

  private remove(v: Vehicle) {
    v.destroy();
    this.tweens.killTweensOf(v);
    this.vehicles = this.vehicles.filter((o) => o !== v);
    for (const s of ['left', 'right'] as SlotName[]) if (this.slots[s] === v) this.slots[s] = null;
  }

  // ───────────────────────────── drawing ─────────────────────────────

  private say(x: number, y: number, text: string, color = '#ffffff', size = 15) {
    const t = this.add
      .text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, color, backgroundColor: '#1b1d22dd', padding: { x: 6, y: 3 } })
      .setOrigin(0.5, 1)
      .setDepth(9);
    this.tweens.add({ targets: t, y: y - 26, alpha: 0, delay: 700, duration: 900, onComplete: () => t.destroy() });
  }

  private drawFx() {
    const g = this.fx;
    g.clear();

    // Hold bars at the stop lines.
    if (this.stopped.top) {
      g.fillStyle(0xff3b30, 0.9).fillRect(STOP_TOP_X, 252, 6, MEDIAN_TOP - 252);
      g.fillStyle(0xff3b30, 0.12).fillRect(STOP_TOP_X - 60, 252, 60, MEDIAN_TOP - 252);
    }
    if (this.stopped.bottom) {
      g.fillStyle(0xff3b30, 0.9).fillRect(STOP_BOTTOM_X - 6, MEDIAN_BOTTOM, 6, 448 - MEDIAN_BOTTOM);
      g.fillStyle(0xff3b30, 0.12).fillRect(STOP_BOTTOM_X, MEDIAN_BOTTOM, 60, 448 - MEDIAN_BOTTOM);
    }

    // Waiting cars: exit path preview, patience bar, key hint.
    for (const slot of ['left', 'right'] as SlotName[]) {
      const v = this.slots[slot];
      const cap = this.keycaps[slot];
      const waiting = v?.state === 'wait';
      cap.setVisible(waiting);
      if (!v || !waiting) continue;
      const turn = SLOT_TURN[slot];
      const safe = this.exitClear(turn);
      g.fillStyle(safe ? 0x7cfc8a : 0xffb347, 0.85);
      const len = arcLen(turn.exit);
      for (let t = 14; t < len; t += 12) {
        const p = arcPoint(turn.exit, t);
        g.fillRect(p.x - 2, p.y - 2, 4, 4);
      }
      const frac = Math.max(0, v.patience / v.patienceMax);
      const bx = slot === 'left' ? turn.slotX - 26 : turn.slotX + 21;
      g.fillStyle(0x111111, 0.85).fillRect(bx, MEDIAN_Y - 26, 6, 52);
      g.fillStyle(frac > 0.5 ? 0x7cfc8a : frac > 0.25 ? 0xffd23f : 0xff5a4f).fillRect(bx + 1, MEDIAN_Y + 25 - 50 * frac, 4, 50 * frac);
      cap.setScale(1 + 0.08 * Math.sin(this.time.now / 120));
    }

    // Angry drivers.
    for (const v of this.vehicles) {
      if (v.state === 'lane' && v.angry) {
        g.fillStyle(0xff3b30).fillRect(v.x - 2, v.y - 26, 4, 8).fillRect(v.x - 2, v.y - 16, 4, 3);
      }
    }
  }

  private buildHud() {
    this.hudG = this.add.graphics().setDepth(10);
    const t = (x: number, y: number, size = 18, color = '#ffffff') =>
      this.add.text(x, y, '', { fontFamily: FONT, fontSize: `${size}px`, color }).setDepth(11);
    this.txt = {
      cash: t(18, 10, 22, '#ffe066'),
      repLabel: t(250, 12),
      clock: t(W / 2 - 40, 8, 26),
      served: t(W - 330, 12),
      crashes: t(W - 160, 12),
      top: t(18, H - 28, 16),
      bottom: t(290, H - 28, 16),
      help: t(600, H - 28, 16, '#c9ccd1'),
    };
    this.txt.repLabel.setText('REPUTATION');
    this.txt.help.setText('A / D  wave the waiting car through      P  pause      N  music');

    this.keycaps = {
      left: this.add.text(TURNS.bottom.slotX - 46, MEDIAN_Y, 'A', this.capStyle()).setOrigin(0.5).setDepth(9),
      right: this.add.text(TURNS.top.slotX + 46, MEDIAN_Y, 'D', this.capStyle()).setOrigin(0.5).setDepth(9),
    };

    this.pauseText = this.add
      .text(W / 2, H / 2, 'PAUSED\n\nP to resume', { fontFamily: FONT, fontSize: '40px', color: '#ffffff', align: 'center', backgroundColor: '#000000aa', padding: { x: 40, y: 24 } })
      .setOrigin(0.5)
      .setDepth(20)
      .setVisible(false);
  }

  private capStyle(): Phaser.Types.GameObjects.Text.TextStyle {
    return { fontFamily: FONT, fontSize: '18px', color: '#1b1d22', backgroundColor: '#ffe066', padding: { x: 7, y: 2 } };
  }

  private updateHud() {
    const g = this.hudG;
    g.clear();
    g.fillStyle(0x0d0f12, 0.82).fillRect(0, 0, W, 44).fillRect(0, H - 36, W, 36);

    const repX = 360;
    g.fillStyle(0x2a2d33).fillRect(repX, 14, 200, 16);
    const rc = this.rep > 60 ? 0x7cfc8a : this.rep > 30 ? 0xffd23f : 0xff5a4f;
    g.fillStyle(rc).fillRect(repX + 2, 16, 196 * (this.rep / 100), 12);

    const mins = 16 * 60 + Math.floor((this.elapsed / SHIFT_SECONDS) * 120);
    const hh = String(Math.floor(mins / 60)).padStart(2, '0');
    const mm = String(mins % 60).padStart(2, '0');
    this.txt.cash.setText(rupiah(this.cash));
    this.txt.clock.setText(`${hh}:${mm}`);
    this.txt.served.setText(`SERVED ${this.served}`);
    this.txt.crashes.setText(`CRASHES ${this.crashes}`);
    const lane = (k: string, label: string, s: Side) => {
      const held = this.stopped[s];
      this.txt[k].setText(`${s === 'top' ? 'W' : 'S'}  ${label}: ${held ? 'CLOSED' : 'OPEN'}`).setColor(held ? '#ff6b6b' : '#7cfc8a');
    };
    lane('top', 'TOP U-TURN LANE', 'top');
    lane('bottom', 'BOTTOM U-TURN LANE', 'bottom');
  }

  private endShift(fired: boolean) {
    this.over = true;
    music.stop();
    this.updateHud();
    const best = Math.max(this.cash, loadBest());
    saveBest(best);
    const newBest = best === this.cash && this.cash > 0;
    if (fired) sfx.bad();
    else sfx.whistle(true);

    this.add.rectangle(0, 0, W, H, 0x000000, 0.6).setOrigin(0).setDepth(20);
    this.add.rectangle(W / 2, H / 2, 560, 400, 0x1b1d22).setStrokeStyle(4, fired ? 0xff5a4f : 0xffb23f).setDepth(21);
    const t = (y: number, s: string, size: number, color = '#ffffff') =>
      this.add.text(W / 2, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, align: 'center' }).setOrigin(0.5).setDepth(22);

    t(H / 2 - 150, fired ? 'FIRED!' : 'SHIFT OVER', 52, fired ? '#ff6b6b' : '#ffb23f');
    t(H / 2 - 98, fired ? '"Warga sudah nggak percaya, Pak..."' : '"Lumayan buat makan malam."', 18, '#c9ccd1');
    t(H / 2 - 40, `Earnings   ${rupiah(this.cash)}`, 26, '#ffe066');
    t(H / 2, `Cars served   ${this.served}`, 22);
    t(H / 2 + 34, `Crashes   ${this.crashes}`, 22);
    t(H / 2 + 72, newBest ? 'NEW BEST!' : `Best   ${rupiah(best)}`, 20, newBest ? '#7cfc8a' : '#c9ccd1');
    t(H / 2 + 140, 'ENTER  play again      M  menu', 20, '#ffffff');
  }
}
