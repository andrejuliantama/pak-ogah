import Phaser from 'phaser';

// All art is generated at boot: chunky blocks with a light top edge and a dark
// bottom edge, so everything reads as small voxel models seen from above.

type G = Phaser.GameObjects.Graphics;

export const CAR_COLORS = [0xd93b3b, 0xf2f2f2, 0xa9b1b8, 0x2b2b2b, 0x3b6fd9, 0xe6c229, 0x5d8a3a];
export const RIDERS = [
  { jacket: 0x2f8a3e, helmet: 0x2f8a3e }, // ojol green
  { jacket: 0x3a3a3a, helmet: 0xd93b3b },
  { jacket: 0x2c4f8a, helmet: 0xf2f2f2 },
  { jacket: 0xb33a3a, helmet: 0x222222 },
  { jacket: 0x6b4f2c, helmet: 0xe6c229 },
];
export const ANGKOT_COLORS = [0x2a78c9, 0xc0392b];
export const TRUCK_CABS = [0xe6a817, 0x3a8a4a];

export function shade(c: number, f: number): number {
  let r = (c >> 16) & 255;
  let g = (c >> 8) & 255;
  let b = c & 255;
  if (f >= 0) {
    r += (255 - r) * f;
    g += (255 - g) * f;
    b += (255 - b) * f;
  } else {
    r *= 1 + f;
    g *= 1 + f;
    b *= 1 + f;
  }
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}

/** A block: dark outline, base colour, light top band, dark bottom band. */
export function box(g: G, x: number, y: number, w: number, h: number, color: number, bevel = true) {
  g.fillStyle(shade(color, -0.45)).fillRect(x, y, w, h);
  g.fillStyle(color).fillRect(x + 1, y + 1, w - 2, h - 2);
  if (bevel && h > 5) {
    const b = Math.max(1, Math.floor(h * 0.18));
    g.fillStyle(shade(color, 0.3)).fillRect(x + 1, y + 1, w - 2, b);
    g.fillStyle(shade(color, -0.22)).fillRect(x + 1, y + h - 1 - b, w - 2, b);
  }
}

const GLASS = 0x22303d;

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void) {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

function lights(g: G, ox: number, oy: number, L: number, Wd: number) {
  g.fillStyle(0xfff6c2).fillRect(ox + L - 3, oy + 2, 2, 4).fillRect(ox + L - 3, oy + Wd - 6, 2, 4);
  g.fillStyle(0xd62828).fillRect(ox + 1, oy + 2, 2, 4).fillRect(ox + 1, oy + Wd - 6, 2, 4);
}

function car(scene: Phaser.Scene, key: string, L: number, Wd: number, color: number, extra?: (g: G, ox: number, oy: number) => void) {
  const ox = 3;
  const oy = 4;
  make(scene, key, L + 6, Wd + 8, (g) => {
    g.fillStyle(0x151515);
    g.fillRect(ox + L * 0.14, oy - 2, L * 0.17, Wd + 4);
    g.fillRect(ox + L * 0.68, oy - 2, L * 0.17, Wd + 4);
    box(g, ox, oy, L, Wd, color);
    g.fillStyle(GLASS).fillRect(ox + L * 0.6, oy + 3, L * 0.16, Wd - 6);
    g.fillStyle(0x6f8ba3).fillRect(ox + L * 0.7, oy + 4, 2, Wd - 8);
    g.fillStyle(GLASS).fillRect(ox + L * 0.2, oy + 3, L * 0.12, Wd - 6);
    box(g, ox + L * 0.31, oy + 3, L * 0.3, Wd - 6, shade(color, 0.12));
    lights(g, ox, oy, L, Wd);
    extra?.(g, ox, oy);
  });
}

export function generateTextures(scene: Phaser.Scene) {
  CAR_COLORS.forEach((c, i) => car(scene, `car_${i}`, 50, 26, c));

  car(scene, 'taxi_0', 50, 26, 0x5fb3e6, (g, ox, oy) => {
    box(g, ox + 50 * 0.42, oy + 13 - 4, 8, 8, 0xfff2a8);
  });

  car(scene, 'sedan_0', 58, 27, 0x17181c, (g, ox, oy) => {
    g.fillStyle(0xc9d1d9).fillRect(ox + 2, oy + 1, 58 - 4, 1).fillRect(ox + 2, oy + 25, 58 - 4, 1);
  });

  ANGKOT_COLORS.forEach((c, i) => {
    const L = 56;
    const Wd = 28;
    const ox = 3;
    const oy = 4;
    make(scene, `angkot_${i}`, L + 6, Wd + 8, (g) => {
      g.fillStyle(0x151515).fillRect(ox + L * 0.12, oy - 2, L * 0.15, Wd + 4).fillRect(ox + L * 0.72, oy - 2, L * 0.15, Wd + 4);
      box(g, ox, oy, L, Wd, c);
      g.fillStyle(GLASS).fillRect(ox + L * 0.84, oy + 3, L * 0.1, Wd - 6);
      box(g, ox + L * 0.08, oy + 3, L * 0.76, Wd - 6, shade(c, 0.15));
      g.fillStyle(0xf2f2f2).fillRect(ox + L * 0.08, oy + Wd / 2 - 2, L * 0.76, 4);
      g.fillStyle(shade(c, -0.3));
      for (let x = ox + L * 0.16; x < ox + L * 0.8; x += 8) g.fillRect(x, oy + 4, 1, Wd - 8);
      lights(g, ox, oy, L, Wd);
    });
  });

  {
    const L = 30;
    const Wd = 20;
    const ox = 3;
    const oy = 4;
    make(scene, 'bajaj_0', L + 6, Wd + 8, (g) => {
      g.fillStyle(0x151515).fillRect(ox + L - 6, oy + Wd / 2 - 2, 6, 4);
      g.fillRect(ox + 3, oy - 2, 6, Wd + 4);
      box(g, ox, oy, L, Wd, 0x2a6fb0);
      box(g, ox + 2, oy + 2, L * 0.62, Wd - 4, 0x3f88cc);
      g.fillStyle(GLASS).fillRect(ox + L * 0.68, oy + 3, 4, Wd - 6);
      g.fillStyle(0xfff6c2).fillRect(ox + L - 2, oy + Wd / 2 - 2, 2, 4);
    });
  }

  TRUCK_CABS.forEach((cab, i) => {
    const L = 82;
    const Wd = 32;
    const ox = 3;
    const oy = 4;
    make(scene, `truck_${i}`, L + 6, Wd + 8, (g) => {
      g.fillStyle(0x151515);
      [0.1, 0.26, 0.8].forEach((p) => g.fillRect(ox + L * p, oy - 2, L * 0.1, Wd + 4));
      const tarp = i === 0 ? 0x3f7d3a : 0x2f5f9a;
      box(g, ox, oy, L * 0.72, Wd, tarp);
      g.fillStyle(shade(tarp, -0.3));
      for (let x = ox + 8; x < ox + L * 0.7; x += 9) g.fillRect(x, oy + 2, 2, Wd - 4);
      box(g, ox + L * 0.74, oy + 1, L * 0.26, Wd - 2, cab);
      g.fillStyle(GLASS).fillRect(ox + L - 8, oy + 5, 4, Wd - 10);
      g.fillStyle(0xfff6c2).fillRect(ox + L - 2, oy + 3, 2, 5).fillRect(ox + L - 2, oy + Wd - 8, 2, 5);
    });
  });

  RIDERS.forEach((r, i) => {
    const L = 28;
    const Wd = 12;
    const ox = 3;
    const oy = 4;
    make(scene, `motor_${i}`, L + 6, Wd + 8, (g) => {
      g.fillStyle(0x151515).fillRect(ox + L - 7, oy + Wd / 2 - 2, 7, 4).fillRect(ox, oy + Wd / 2 - 2, 7, 4);
      g.fillStyle(0x3a3d42).fillRect(ox + 5, oy + Wd / 2 - 3, L - 10, 6);
      g.fillStyle(0x666a70).fillRect(ox + L * 0.7, oy - 1, 2, Wd + 2);
      box(g, ox + L * 0.28, oy, 10, Wd, r.jacket);
      box(g, ox + L * 0.42, oy + Wd / 2 - 4, 8, 8, r.helmet);
      g.fillStyle(0x1a1a1a).fillRect(ox + L * 0.42 + 6, oy + Wd / 2 - 3, 2, 6);
      g.fillStyle(0xfff6c2).fillRect(ox + L - 2, oy + Wd / 2 - 1, 2, 2);
    });
  });

  // Pak Ogah, front view, 32×48. Original look: blue cap, orange vest, towel on shoulder.
  make(scene, 'ogah', 32, 50, (g) => {
    const skin = 0xc98d5c;
    g.fillStyle(0x4a3b2a).fillRect(10, 32, 5, 13).fillRect(17, 32, 5, 13);
    g.fillStyle(0x222222).fillRect(9, 45, 7, 3).fillRect(16, 45, 7, 3);
    box(g, 8, 16, 16, 18, 0xe9e3d3, false);
    box(g, 8, 17, 16, 16, 0xff7f1f);
    g.fillStyle(0xdfe6ea).fillRect(8, 25, 16, 3);
    g.fillStyle(0xe9e3d3).fillRect(14, 16, 4, 5);
    box(g, 10, 4, 12, 13, skin, false);
    g.fillStyle(0x111111).fillRect(13, 10, 2, 2).fillRect(18, 10, 2, 2);
    g.fillStyle(0x2a1d14).fillRect(13, 13, 7, 2);
    box(g, 9, 1, 14, 6, 0x2e5aa8, false);
    g.fillStyle(0x1f3f7a).fillRect(8, 6, 16, 2);
    box(g, 20, 14, 6, 9, 0xf5f5f0, false);
  });

  make(scene, 'ogah_arm', 6, 17, (g) => {
    g.fillStyle(0xe9e3d3).fillRect(0, 0, 6, 5);
    g.fillStyle(0xc98d5c).fillRect(1, 5, 4, 9);
    g.fillStyle(0xa8714a).fillRect(1, 13, 4, 4);
  });

  // Pak Ogah's anak buah (helper), front view 28×46: backwards green cap,
  // red tee under a yellow vest, jeans. He holds a glowing traffic baton.
  make(scene, 'helper', 28, 46, (g) => {
    const skin = 0xb47a4c;
    g.fillStyle(0x2e4a7a).fillRect(9, 30, 4, 12).fillRect(15, 30, 4, 12);
    g.fillStyle(0x222222).fillRect(8, 42, 6, 3).fillRect(15, 42, 6, 3);
    box(g, 7, 15, 14, 16, 0xc0392b, false);
    box(g, 7, 16, 14, 14, 0xf2d03b);
    g.fillStyle(0xc0392b).fillRect(12, 16, 4, 14);
    g.fillStyle(0xdfe6ea).fillRect(7, 23, 14, 2);
    box(g, 9, 4, 10, 12, skin, false);
    g.fillStyle(0x111111).fillRect(11, 9, 2, 2).fillRect(15, 9, 2, 2);
    g.fillStyle(0x6b3a22).fillRect(12, 13, 4, 1);
    box(g, 8, 1, 12, 5, 0x2f8a3e, false);
    g.fillStyle(0x24702f).fillRect(14, 0, 8, 3);
  });

  make(scene, 'helper_arm', 6, 26, (g) => {
    g.fillStyle(0xc0392b).fillRect(0, 0, 6, 4);
    g.fillStyle(0xb47a4c).fillRect(1, 4, 4, 8);
    g.fillStyle(0x94603a).fillRect(1, 11, 4, 3);
    g.fillStyle(0xff5a1f).fillRect(1, 14, 4, 10);
    g.fillStyle(0xffd2a8).fillRect(1, 22, 4, 3);
  });

  make(scene, 'px', 4, 4, (g) => g.fillStyle(0xffffff).fillRect(0, 0, 4, 4));
}
