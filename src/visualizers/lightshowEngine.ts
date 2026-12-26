import {
  AudioAnalysisFrame,
  GridMatrix,
  LaunchpadModelId,
  LightshowEffectId,
  LightshowSettings,
  RGBColor,
  VisualizerRenderOutput,
} from '../types/tabmeter';
import { quantizeLaunchpadSRG } from '../midi/launchpadMidi';

export interface LightshowEffectDef {
  id: LightshowEffectId;
  name: string;
  shortName: string;
  description: string;
}

export const LIGHTSHOW_EFFECTS: LightshowEffectDef[] = [
  { id: 'plasma', name: 'Plasma', shortName: 'Plsm', description: 'Flowing multi-wave interference plasma with smooth iridescent color.' },
  { id: 'matrix', name: 'Matrix', shortName: 'Mtrx', description: 'Falling digital rain streaks with bright white-hot heads and fading tails.' },
  { id: 'fire', name: 'Fire', shortName: 'Fire', description: 'Rising ember flame simulation moving from deep crimson to amber tips.' },
  { id: 'aurora', name: 'Aurora', shortName: 'Aura', description: 'Shimmering Northern Lights curtains drifting softly across the grid.' },
  { id: 'breathe', name: 'Breathe', shortName: 'Brth', description: 'Calm concentric radial breathing glow expanding from the center pads.' },
  { id: 'sweep', name: 'Sweep', shortName: 'Swep', description: 'Diagonal chromatic laser waves sweeping smoothly across all 64 pads.' },
  { id: 'stars', name: 'Stars', shortName: 'Star', description: 'Twinkling starfield sparks blooming smoothly to bright cores and decaying.' },
  { id: 'snake', name: 'Snake', shortName: 'Snak', description: 'Autonomous glowing light-cycle snake weaving after a pulsing target.' },
];

function hsvToRgb(h: number, s: number, v: number): RGBColor {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, s));
  const val = Math.max(0, Math.min(1, v));
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hue < 60) {
    r1 = c;
    g1 = x;
  } else if (hue < 120) {
    r1 = x;
    g1 = c;
  } else if (hue < 180) {
    g1 = c;
    b1 = x;
  } else if (hue < 240) {
    g1 = x;
    b1 = c;
  } else if (hue < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

interface MatrixColumn {
  y: number;
  speed: number;
  length: number;
  delay: number;
}

interface StarSpark {
  row: number;
  col: number;
  age: number;
  life: number;
  hueOffset: number;
}

interface GridPoint {
  r: number;
  c: number;
}

export class LaunchpadLightshowEngine {
  private lastNow: number | null = null;
  private time = 0;
  private cycleTimer = 0;
  private cycleIndex = 0;

  // Matrix rain state
  private matrixCols: MatrixColumn[] = Array.from({ length: 8 }, (_, i) => ({
    y: -Math.random() * 8 - i * 0.6,
    speed: 3.4 + Math.random() * 3.8,
    length: 3 + Math.random() * 3.5,
    delay: Math.random() * 1.4,
  }));

  // Fire heat buffer (row 0 = top, row 7 = bottom)
  private fireHeat: Float32Array = new Float32Array(64);
  private fireTickAccum = 0;

  // Starfield state
  private stars: StarSpark[] = [];
  private starSpawnAccum = 0;

  // Snake autonomous light-cycle state
  private snakeBody: GridPoint[] = [
    { r: 4, c: 3 },
    { r: 4, c: 2 },
    { r: 4, c: 1 },
    { r: 4, c: 0 },
  ];
  private snakeFood: GridPoint = { r: 2, c: 6 };
  private snakeMoveAccum = 0;
  private snakeTargetLen = 7;

  private tintColor(
    baseHue: number,
    spectrumHue: number,
    sat: number,
    val: number,
    settings: LightshowSettings,
    audioBoost: number
  ): RGBColor {
    const v = Math.max(0, Math.min(1, val * settings.brightness * (1 + audioBoost * 0.45)));
    if (v <= 0.01) return { r: 0, g: 0, b: 0 };
    const hue =
      settings.colorMode === 'tint'
        ? baseHue
        : settings.colorMode === 'audio'
        ? (baseHue + spectrumHue * 0.45 + audioBoost * 80) % 360
        : spectrumHue % 360;
    const s = Math.max(0.15, Math.min(1, sat - audioBoost * 0.18));
    return hsvToRgb(hue, s, v);
  }

  public getActiveEffect(settings: LightshowSettings): LightshowEffectId {
    if (!settings.autoCycle) return settings.effect;
    return LIGHTSHOW_EFFECTS[this.cycleIndex % LIGHTSHOW_EFFECTS.length].id;
  }

  public resetCycle(effect: LightshowEffectId): void {
    const idx = LIGHTSHOW_EFFECTS.findIndex((e) => e.id === effect);
    this.cycleIndex = idx >= 0 ? idx : 0;
    this.cycleTimer = 0;
  }

  private stepFire(dt: number, speed: number, audioBoost: number): void {
    this.fireTickAccum += dt * (11 + speed * 9);
    const steps = Math.min(3, Math.floor(this.fireTickAccum));
    if (steps <= 0) return;
    this.fireTickAccum -= steps;

    for (let s = 0; s < steps; s++) {
      // Cool and diffuse upward
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 8; c++) {
          const below = this.fireHeat[(r + 1) * 8 + c];
          const left = this.fireHeat[(r + 1) * 8 + Math.max(0, c - 1)];
          const right = this.fireHeat[(r + 1) * 8 + Math.min(7, c + 1)];
          const avg = below * 0.62 + (left + right) * 0.19;
          const cool = 0.08 + Math.random() * 0.13;
          this.fireHeat[r * 8 + c] = Math.max(0, avg - cool);
        }
      }
      // Feed bottom row with lively flickering heat
      for (let c = 0; c < 8; c++) {
        const spark = 0.68 + Math.random() * 0.36 + audioBoost * 0.28;
        this.fireHeat[7 * 8 + c] = Math.min(1, spark);
      }
    }
  }

  private stepMatrix(dt: number, speed: number, audioBoost: number): void {
    const mul = 0.65 + speed * 0.8 + audioBoost * 0.8;
    for (let c = 0; c < 8; c++) {
      const col = this.matrixCols[c];
      if (col.delay > 0) {
        col.delay -= dt * mul;
        continue;
      }
      col.y += col.speed * dt * mul;
      if (col.y - col.length > 8.5) {
        col.y = -Math.random() * 2.5;
        col.speed = 3.2 + Math.random() * 4.2;
        col.length = 2.8 + Math.random() * 3.8;
        col.delay = Math.random() * 0.9;
      }
    }
  }

  private stepStars(dt: number, speed: number, audioBoost: number): void {
    const spawnRate = 2.8 + speed * 3.5 + audioBoost * 10;
    this.starSpawnAccum += dt * spawnRate;
    while (this.starSpawnAccum >= 1) {
      this.starSpawnAccum -= 1;
      if (this.stars.length < 22) {
        const row = Math.floor(Math.random() * 8);
        const col = Math.floor(Math.random() * 8);
        if (!this.stars.some((s) => s.row === row && s.col === col)) {
          this.stars.push({
            row,
            col,
            age: 0,
            life: 0.75 + Math.random() * 1.15,
            hueOffset: Math.random() * 90 - 45,
          });
        }
      }
    }
    for (let i = this.stars.length - 1; i >= 0; i--) {
      this.stars[i].age += dt * (0.65 + speed * 0.45);
      if (this.stars[i].age >= this.stars[i].life) {
        this.stars.splice(i, 1);
      }
    }
  }

  private stepSnake(dt: number, speed: number, audioBoost: number): void {
    this.snakeMoveAccum += dt * (4.2 + speed * 4.0 + audioBoost * 5.0);
    if (this.snakeMoveAccum < 1) return;
    this.snakeMoveAccum -= 1;

    const head = this.snakeBody[0];
    const dirs: GridPoint[] = [
      { r: -1, c: 0 },
      { r: 1, c: 0 },
      { r: 0, c: -1 },
      { r: 0, c: 1 },
    ];

    const bodySet = new Set(
      this.snakeBody.slice(0, -1).map((p) => `${p.r}:${p.c}`)
    );

    const candidates = dirs
      .map((d) => ({ r: head.r + d.r, c: head.c + d.c }))
      .filter((p) => p.r >= 0 && p.r < 8 && p.c >= 0 && p.c < 8 && !bodySet.has(`${p.r}:${p.c}`));

    if (candidates.length === 0) {
      // Gracefully reset if boxed in
      this.snakeBody = [{ r: 4, c: 3 }, { r: 4, c: 2 }, { r: 4, c: 1 }];
      this.snakeTargetLen = 6;
      return;
    }

    candidates.sort((a, b) => {
      const da = Math.abs(a.r - this.snakeFood.r) + Math.abs(a.c - this.snakeFood.c);
      const db = Math.abs(b.r - this.snakeFood.r) + Math.abs(b.c - this.snakeFood.c);
      return da - db + (Math.random() - 0.5) * 0.85;
    });

    const nextHead = candidates[0];
    this.snakeBody.unshift(nextHead);

    if (nextHead.r === this.snakeFood.r && nextHead.c === this.snakeFood.c) {
      this.snakeTargetLen = Math.min(12, this.snakeTargetLen + 1);
      // Spawn new food on an empty pad
      const occupied = new Set(this.snakeBody.map((p) => `${p.r}:${p.c}`));
      const free: GridPoint[] = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (!occupied.has(`${r}:${c}`)) free.push({ r, c });
        }
      }
      if (free.length > 0) {
        this.snakeFood = free[Math.floor(Math.random() * free.length)];
      }
    }

    while (this.snakeBody.length > this.snakeTargetLen) {
      this.snakeBody.pop();
    }
  }

  public render(
    settings: LightshowSettings,
    model: LaunchpadModelId,
    now: number,
    audioFrame?: AudioAnalysisFrame
  ): VisualizerRenderOutput {
    const dt = this.lastNow === null ? 0.016 : Math.min(0.08, Math.max(0, (now - this.lastNow) / 1000));
    this.lastNow = now;

    const audioBoost =
      audioFrame && settings.colorMode === 'audio'
        ? Math.min(1, audioFrame.bassEnergy * 0.8 + audioFrame.transient * 0.65)
        : 0;

    if (settings.autoCycle) {
      this.cycleTimer += dt;
      if (this.cycleTimer >= Math.max(4, settings.cycleSeconds)) {
        this.cycleTimer = 0;
        this.cycleIndex = (this.cycleIndex + 1) % LIGHTSHOW_EFFECTS.length;
      }
    }

    const activeEffect = this.getActiveEffect(settings);
    this.time += dt * (0.55 + settings.speed * 0.9 + audioBoost * 0.7);

    const grid: GridMatrix = Array.from({ length: 8 }, () =>
      Array.from({ length: 8 }, () => ({ r: 0, g: 0, b: 0 }))
    );

    if (activeEffect === 'plasma') {
      const t = this.time * 1.15;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const v1 = Math.sin(c * 0.65 + t);
          const v2 = Math.sin(r * 0.7 - t * 0.85);
          const v3 = Math.sin((c + r) * 0.45 + t * 0.6);
          const dx = c - 3.5 + Math.sin(t * 0.5) * 1.8;
          const dy = r - 3.5 + Math.cos(t * 0.6) * 1.8;
          const v4 = Math.sin(Math.sqrt(dx * dx + dy * dy) * 0.95 - t * 1.1);
          const norm = (v1 + v2 + v3 + v4) / 4; // -1..1
          const bright = 0.25 + (norm * 0.5 + 0.5) * 0.75;
          const hue = (settings.hue + (norm * 0.5 + 0.5) * 185 + this.time * 22) % 360;
          grid[r][c] = this.tintColor(settings.hue, hue, 0.95, bright, settings, audioBoost);
        }
      }
    } else if (activeEffect === 'matrix') {
      this.stepMatrix(dt, settings.speed, audioBoost);
      for (let c = 0; c < 8; c++) {
        const col = this.matrixCols[c];
        for (let r = 0; r < 8; r++) {
          const dist = col.y - r;
          if (dist < -0.25 || dist > col.length) continue;
          if (dist >= -0.25 && dist < 0.65) {
            // White-hot leading droplet head
            const headHue = settings.colorMode === 'spectrum' ? 148 : settings.hue;
            grid[r][c] = this.tintColor(settings.hue, headHue, 0.22, 1.0, settings, audioBoost);
          } else {
            const fade = Math.max(0, 1 - dist / col.length);
            const trailHue = settings.colorMode === 'spectrum' ? 140 + (c * 5) : settings.hue;
            grid[r][c] = this.tintColor(
              settings.hue,
              trailHue,
              0.92,
              Math.pow(fade, 1.35) * 0.92,
              settings,
              audioBoost
            );
          }
        }
      }
    } else if (activeEffect === 'fire') {
      this.stepFire(dt, settings.speed, audioBoost);
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const heat = this.fireHeat[r * 8 + c];
          if (heat <= 0.04) continue;
          const hue =
            settings.colorMode === 'tint'
              ? settings.hue
              : Math.min(56, heat * 56);
          const sat = heat > 0.85 ? 1 - (heat - 0.85) * 3.8 : 0.96;
          grid[r][c] = this.tintColor(settings.hue, hue, sat, Math.pow(heat, 0.9), settings, audioBoost);
        }
      }
    } else if (activeEffect === 'aurora') {
      const t = this.time * 0.9;
      for (let c = 0; c < 8; c++) {
        const centerRow = 3.2 + Math.sin(c * 0.65 + t * 0.9) * 1.9 + Math.cos(c * 0.35 - t * 0.5) * 0.9;
        const curtainHue = 152 + Math.sin(c * 0.5 + t * 0.45) * 58 + (c / 7) * 42;
        for (let r = 0; r < 8; r++) {
          const dist = Math.abs(r - centerRow);
          const glow = Math.exp(-(dist * dist) / 4.2);
          const shimmer = 0.72 + Math.sin(r * 0.9 - t * 2.2 + c * 1.1) * 0.28;
          const val = glow * shimmer;
          if (val > 0.04) {
            grid[r][c] = this.tintColor(settings.hue, curtainHue, 0.9, val, settings, audioBoost);
          }
        }
      }
    } else if (activeEffect === 'breathe') {
      const breath = Math.sin(this.time * 1.6) * 0.5 + 0.5;
      const radius = 1.6 + breath * 3.7 + audioBoost * 1.2;
      const hue = settings.hue + Math.sin(this.time * 0.35) * 35;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const dx = c - 3.5;
          const dy = r - 3.5;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const norm = Math.max(0, 1 - dist / Math.max(0.8, radius));
          const val = Math.pow(norm, 1.55) * (0.45 + breath * 0.55);
          if (val > 0.03) {
            const sat = 0.92 - Math.pow(norm, 2.5) * 0.45;
            grid[r][c] = this.tintColor(settings.hue, hue + dist * 16, sat, val, settings, audioBoost);
          }
        }
      }
    } else if (activeEffect === 'sweep') {
      const t = this.time * 1.85;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const diag = (r + c) / 14;
          const wave = Math.sin(diag * Math.PI * 2.2 - t * 2.2);
          const val = Math.pow(Math.max(0, wave * 0.5 + 0.5), 1.9);
          const hue = (settings.hue + diag * 240 + this.time * 40) % 360;
          if (val > 0.04) {
            grid[r][c] = this.tintColor(settings.hue, hue, 0.94, val, settings, audioBoost);
          }
        }
      }
    } else if (activeEffect === 'stars') {
      this.stepStars(dt, settings.speed, audioBoost);
      for (const s of this.stars) {
        const p = s.age / s.life;
        const env = Math.sin(p * Math.PI);
        const val = Math.pow(env, 1.1);
        const sat = 0.85 - env * 0.6;
        const hue = (settings.hue + s.hueOffset + 360) % 360;
        grid[s.row][s.col] = this.tintColor(settings.hue, hue, sat, val, settings, audioBoost);
      }
    } else if (activeEffect === 'snake') {
      this.stepSnake(dt, settings.speed, audioBoost);
      // Pulsing food beacon
      const foodPulse = 0.55 + Math.sin(this.time * 6.5) * 0.45;
      const foodHue = settings.colorMode === 'tint' ? (settings.hue + 160) % 360 : 12;
      grid[this.snakeFood.r][this.snakeFood.c] = hsvToRgb(
        foodHue,
        0.95,
        foodPulse * settings.brightness
      );
      // Tapering glowing snake trail
      const len = this.snakeBody.length;
      for (let i = len - 1; i >= 0; i--) {
        const pt = this.snakeBody[i];
        const frac = 1 - i / Math.max(1, len);
        const isHead = i === 0;
        const hue = (settings.hue + i * 14) % 360;
        const sat = isHead ? 0.25 : 0.94;
        const val = isHead ? 1.0 : 0.22 + frac * 0.78;
        grid[pt.r][pt.c] = this.tintColor(settings.hue, hue, sat, val, settings, audioBoost);
      }
    }

    // Quantize for Launchpad S 2-bit RG if selected
    if (model === 's') {
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          grid[r][c] = quantizeLaunchpadSRG(grid[r][c]);
        }
      }
    }

    // Top row: highlight active effect (clickable 1..8)
    const activeIdx = LIGHTSHOW_EFFECTS.findIndex((e) => e.id === activeEffect);
    const topRow: RGBColor[] = LIGHTSHOW_EFFECTS.map((_, i) => {
      const col =
        i === activeIdx
          ? hsvToRgb(settings.hue, 0.88, settings.brightness * 0.95)
          : hsvToRgb((settings.hue + i * 18) % 360, 0.65, settings.brightness * 0.16);
      return model === 's' ? quantizeLaunchpadSRG(col) : col;
    });

    // Right column: Auto-cycle indicator + Hue / Speed / Brightness indicators
    const rightCol: RGBColor[] = Array.from({ length: 8 }, (_, r) => {
      let col: RGBColor;
      if (r === 0) {
        col = settings.autoCycle
          ? hsvToRgb(192, 0.9, 0.85 * settings.brightness)
          : { r: 16, g: 20, b: 28 };
      } else if (r === 1) {
        col = hsvToRgb(192, 0.7, 0.35 * settings.brightness);
      } else if (r === 2 || r === 3) {
        col = hsvToRgb(settings.hue, 0.95, 0.55 * settings.brightness);
      } else if (r === 4 || r === 5) {
        col = hsvToRgb(145, 0.8, 0.4 * settings.brightness);
      } else {
        col = hsvToRgb(48, 0.75, 0.4 * settings.brightness);
      }
      return model === 's' ? quantizeLaunchpadSRG(col) : col;
    });

    return { grid, topRow, rightCol };
  }
}
