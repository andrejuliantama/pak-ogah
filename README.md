# Pak Ogah Simulator

A 2D blocky traffic game: you're the pak ogah at a Jakarta U-turn. Hold traffic,
wave turning cars through, collect tips, and keep your reputation up until 18:00.

## Run

```bash
npm install
npm run dev      # http://localhost:5180
npm run build    # static build in dist/ (host on itch.io, GitHub Pages, Netlify…)
```

## Controls

| Key | Action |
|---|---|
| W / ↑ | Hold or release the top (eastbound) lanes |
| S / ↓ | Hold or release the bottom (westbound) lanes |
| A / ← | Wave the car in the left slot through (exits into the top lanes) |
| D / → | Wave the car in the right slot through (exits into the bottom lanes) |
| Mouse | Click a lane to hold it, click a waiting car to send it |
| P / Esc | Pause |

The dotted path from a waiting car turns **green** when the lanes it crosses are
held and clear. Sending on orange risks a crash.

## Code map

- `src/config.ts`: road layout, lanes, U-turn arcs, tuning numbers
- `src/textures.ts`: all art, generated as blocky shapes at boot (no image files)
- `src/vehicle.ts`: vehicle types (motor, car, taxi, angkot, bajaj, truck, sedan), collision
- `src/world.ts`: static background (shops, sidewalks, median)
- `src/audio.ts`: synthesized honk, whistle, coin, crash
- `src/scenes/GameScene.ts`: traffic simulation, scoring, HUD

In dev mode the Phaser game is exposed as `window.game` for debugging.

## Deploy

Every push to `main` builds the game and publishes it to GitHub Pages
(`.github/workflows/deploy.yml`).
