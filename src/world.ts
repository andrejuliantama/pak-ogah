import Phaser from 'phaser';
import { FONT, GAP_LEFT, GAP_RIGHT, H, MEDIAN_BOTTOM, MEDIAN_TOP, ROAD_BOTTOM, ROAD_TOP, W } from './config';
import { box, shade } from './textures';

type G = Phaser.GameObjects.Graphics;

const SHOPS = [
  { w: 150, roof: 0xc65b3c, face: 0xe8d9b5, sign: 'WARUNG', signBg: 0xd6402f },
  { w: 170, roof: 0x6f8fa8, face: 0xdfe3e6, sign: 'FOTOKOPI', signBg: 0x2c62b5 },
  { w: 140, roof: 0x8a6b4a, face: 0xf0e2c0, sign: 'BENGKEL', signBg: 0x333333 },
  { w: 160, roof: 0xb04a4a, face: 0xf4efe6, sign: 'APOTEK', signBg: 0x2f9a55 },
  { w: 130, roof: 0x5b7f5b, face: 0xe9e0cc, sign: 'PULSA', signBg: 0xd9a21b },
  { w: 180, roof: 0x9a5a8a, face: 0xeee6f0, sign: 'LAUNDRY', signBg: 0x7a4fb0 },
  { w: 140, roof: 0xc78b3c, face: 0xf2e6cf, sign: 'BAKSO', signBg: 0xc0392b },
  { w: 170, roof: 0x6d6f7a, face: 0xe3ddd0, sign: 'TOKO BESI', signBg: 0x4a4a4a },
];

const BOTTOM_ROOFS = [0xb5553a, 0x7d8a96, 0xa8743f, 0x8e4c4c, 0x5f7f62, 0xc06a3f, 0x7a6a8f, 0x9c7b52];

function tree(g: G, x: number, y: number, s = 30) {
  g.fillStyle(0x000000, 0.25).fillRect(x + 4, y + 6, s, s);
  box(g, x, y, s, s, 0x3f8f3a);
  box(g, x + 4, y + 3, s * 0.55, s * 0.55, 0x5cb04e, false);
}

function sidewalk(g: G, y: number, h: number, curbY: number) {
  g.fillStyle(0xbdb6a8).fillRect(0, y, W, h);
  g.fillStyle(0xaaa395);
  for (let x = 0; x < W; x += 24) g.fillRect(x, y, 1, h);
  for (let yy = y; yy < y + h; yy += 20) g.fillRect(0, yy, W, 1);
  for (let x = 0; x < W; x += 16) {
    g.fillStyle((x / 16) % 2 === 0 ? 0x1f1f1f : 0xf2f2f2).fillRect(x, curbY, 16, 5);
  }
}

export function drawWorld(scene: Phaser.Scene) {
  const g = scene.add.graphics().setDepth(0);

  g.fillStyle(0x6d5f4c).fillRect(0, 0, W, H);

  // North-side shops (we see roof + storefront).
  let x = -20;
  let i = 0;
  while (x < W) {
    const s = SHOPS[i % SHOPS.length];
    const roofTop = 26;
    const faceTop = 106;
    const faceBottom = 150;
    g.fillStyle(s.roof).fillRect(x, roofTop, s.w, faceTop - roofTop);
    g.fillStyle(shade(s.roof, -0.15));
    for (let yy = roofTop + 6; yy < faceTop; yy += 8) g.fillRect(x, yy, s.w, 2);
    g.fillStyle(shade(s.roof, 0.25)).fillRect(x, roofTop, s.w, 3);
    g.fillStyle(s.face).fillRect(x, faceTop, s.w, faceBottom - faceTop);
    g.fillStyle(shade(s.face, -0.35)).fillRect(x, faceTop, s.w, 2).fillRect(x + s.w - 2, faceTop, 2, faceBottom - faceTop);
    // rolling door
    const dw = s.w * 0.5;
    const dx = x + (s.w - dw) / 2;
    g.fillStyle(0x9aa0a6).fillRect(dx, faceTop + 16, dw, faceBottom - faceTop - 16);
    g.fillStyle(0x80868c);
    for (let yy = faceTop + 18; yy < faceBottom; yy += 4) g.fillRect(dx, yy, dw, 1);
    g.fillStyle(0x2b3a48).fillRect(x + 8, faceTop + 18, dx - x - 16, 14).fillRect(dx + dw + 8, faceTop + 18, dx - x - 16, 14);
    // awning stripes + sign board
    for (let k = 0; k < s.w; k += 12) {
      g.fillStyle(k % 24 === 0 ? s.signBg : 0xf5f5f0).fillRect(x + k, faceBottom - 4, 12, 6);
    }
    box(g, x + s.w / 2 - 44, faceTop + 3, 88, 13, s.signBg, false);
    scene.add
      .text(x + s.w / 2, faceTop + 9, s.sign, { fontFamily: FONT, fontSize: '11px', color: '#ffffff' })
      .setOrigin(0.5)
      .setDepth(0);
    x += s.w + 10;
    i++;
  }

  sidewalk(g, 150, ROAD_TOP - 150, ROAD_TOP - 5);
  [60, 330, 900, 1180].forEach((tx) => tree(g, tx, 152));

  // South-side buildings (roofs only, awnings over the sidewalk).
  x = -40;
  i = 0;
  while (x < W) {
    const w = 130 + ((i * 53) % 60);
    const c = BOTTOM_ROOFS[i % BOTTOM_ROOFS.length];
    g.fillStyle(c).fillRect(x, 560, w, 130);
    g.fillStyle(shade(c, -0.15));
    for (let yy = 566; yy < 690; yy += 8) g.fillRect(x, yy, w, 2);
    g.fillStyle(shade(c, 0.25)).fillRect(x, 560, w, 3);
    g.fillStyle(shade(c, -0.4)).fillRect(x + w - 3, 560, 3, 130);
    const aw = i % 2 === 0 ? 0x2f7fc1 : 0xd9a21b;
    for (let k = 0; k < w - 10; k += 12) g.fillStyle(k % 24 === 0 ? aw : 0xf5f5f0).fillRect(x + 5 + k, 550, 12, 10);
    x += w + 10;
    i++;
  }
  sidewalk(g, ROAD_BOTTOM, 40, ROAD_BOTTOM);
  [200, 470, 1040].forEach((tx) => tree(g, tx, 516, 28));
  // gerobak (street food cart) with a little umbrella
  box(g, 760, 522, 40, 20, 0xc0392b);
  box(g, 764, 524, 32, 8, 0xf5f5f0, false);
  g.fillStyle(0x000000, 0.2).fillRect(735, 520, 30, 26);
  box(g, 732, 516, 30, 26, 0x2f7fc1);
  box(g, 740, 522, 14, 14, 0xf2d03b, false);

  // Road.
  g.fillStyle(0x3b3e44).fillRect(0, ROAD_TOP, W, ROAD_BOTTOM - ROAD_TOP);
  g.fillStyle(0x34373c);
  for (let k = 0; k < 220; k++) {
    const px = (k * 977) % W;
    const py = ROAD_TOP + ((k * 613) % (ROAD_BOTTOM - ROAD_TOP));
    g.fillRect(px, py, 6, 4);
  }
  g.fillStyle(0xe8e8e8).fillRect(0, ROAD_TOP + 2, W, 2).fillRect(0, ROAD_BOTTOM - 4, W, 2);
  for (const ly of [250, 450]) {
    for (let k = 0; k < W; k += 40) g.fillRect(k, ly - 1, 20, 3);
  }

  // Median with grass and a painted kerb, gap in the middle for the U-turn.
  const median = (x0: number, x1: number) => {
    g.fillStyle(0x000000, 0.25).fillRect(x0 + 3, MEDIAN_TOP + 5, x1 - x0, MEDIAN_BOTTOM - MEDIAN_TOP);
    g.fillStyle(0x5fae4f).fillRect(x0, MEDIAN_TOP, x1 - x0, MEDIAN_BOTTOM - MEDIAN_TOP);
    for (let k = x0; k < x1; k += 14) {
      const c = Math.floor(k / 14) % 2 === 0 ? 0x1f1f1f : 0xf2c522;
      g.fillStyle(c).fillRect(k, MEDIAN_TOP, Math.min(14, x1 - k), 6).fillRect(k, MEDIAN_BOTTOM - 6, Math.min(14, x1 - k), 6);
    }
    g.fillStyle(0xf2c522).fillRect(x0 === 0 ? x1 - 6 : x0, MEDIAN_TOP, 6, MEDIAN_BOTTOM - MEDIAN_TOP);
    for (let k = x0 + 30; k < x1 - 30; k += 90) {
      box(g, k, MEDIAN_TOP + 20, 26, 26, 0x3f8f3a);
      box(g, k + 4, MEDIAN_TOP + 22, 14, 14, 0x6cc05a, false);
    }
  };
  median(0, GAP_LEFT);
  median(GAP_RIGHT, W);
  g.fillStyle(0x45484e).fillRect(GAP_LEFT, MEDIAN_TOP, GAP_RIGHT - GAP_LEFT, MEDIAN_BOTTOM - MEDIAN_TOP);
}
