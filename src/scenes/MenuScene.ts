import Phaser from 'phaser';
import { sfx } from '../audio';
import { music } from '../music';
import { FONT, H, W, loadBest, rupiah } from '../config';
import { drawWorld } from '../world';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('menu');
  }

  create() {
    drawWorld(this);
    this.add.rectangle(0, 0, W, H, 0x0d0f12, 0.72).setOrigin(0).setDepth(5);

    this.add.image(250, 380, 'ogah').setScale(5).setDepth(6);
    this.add.image(380, 432, 'helper').setScale(3.4).setDepth(6);
    this.add.image(380 + 7 * 3.4, 432 - 7 * 3.4, 'helper_arm').setScale(3.4).setOrigin(0.5, 0.08).setAngle(-150).setDepth(6);
    this.add.image(210, 340, 'ogah_arm').setScale(5).setOrigin(0.5, 0.1).setAngle(150).setDepth(6);

    const t = (x: number, y: number, s: string, size: number, color = '#ffffff') =>
      this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color }).setDepth(7);

    t(480, 120, 'PAK OGAH', 96, '#ffb23f').setStroke('#3a1f00', 10);
    t(486, 228, 'SIMULATOR', 44, '#ffffff');
    t(488, 290, 'Run the U-turn. Keep traffic safe. Earn your coffee money.', 20, '#d6d9de');

    const controls = [
      ['W / S', 'Close or open the U-turn lane (top / bottom)'],
      ['A / D', 'Wave the waiting car through (left / right slot)'],
      ['Mouse', 'Click a side to close its lane, click a waiting car to send it'],
      ['P', 'Pause'],
      ['N', 'Music on / off'],
    ];
    controls.forEach(([k, d], i) => {
      t(488, 350 + i * 34, k, 20, '#ffb23f');
      t(600, 350 + i * 34, d, 20, '#ffffff');
    });

    const best = loadBest();
    if (best > 0) t(488, 524, `Best shift: ${rupiah(best)}`, 20, '#7cfc8a');

    const prompt = t(488, 576, 'Press ENTER or click to start your shift', 26, '#ffffff');
    this.tweens.add({ targets: prompt, alpha: 0.35, duration: 600, yoyo: true, repeat: -1 });

    const go = () => {
      sfx.unlock();
      sfx.whistle(true);
      this.scene.start('game');
    };
    music.start('menu'); // only plays once audio is unlocked (e.g. coming back from a shift)
    this.input.keyboard!.on('keydown-N', () => music.toggleMute());
    this.input.keyboard!.once('keydown-ENTER', go);
    this.input.keyboard!.once('keydown-SPACE', go);
    this.input.once('pointerdown', go);
    this.events.once('shutdown', () => {
      this.input.keyboard!.removeAllListeners();
      this.input.removeAllListeners('pointerdown');
    });
  }
}
