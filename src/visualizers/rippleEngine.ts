import {
  GridMatrix,
  LaunchpadModelId,
  RGBColor,
  RipplePatternId,
  RippleSettings,
  VisualizerRenderOutput,
} from '../types/tabmeter';
import { quantizeLaunchpadSRG } from '../midi/launchpadMidi';

export interface RipplePatternDef {
  id: RipplePatternId;
  name: string;
  shortName: string;
  description: string;
}

export const RIPPLE_PATTERNS: RipplePatternDef[] = [
  { id: 'ripple', name: 'Ripple', shortName: 'Ripple', description: 'Crisp expanding shockwave rings with hot-core flash and secondary echo.' },
  { id: 'cross', name: 'Cross', shortName: 'Cross', description: 'High-speed orthogonal laser heads leaving glowing phosphor trails.' },
  { id: 'fireworks', name: 'Fireworks', shortName: 'Firewk', description: 'Smooth sub-pixel particle bursts with drag, gravity, and ember twinkle.' },
  { id: 'wave', name: 'Wave', shortName: 'Wave', description: 'Traveling multi-crest iridescent waves sweeping smoothly across the grid.' },
  { id: 'spiral', name: 'Spiral', shortName: 'Spiral', description: 'Dual rotating comet arms spiraling outward with silky glowing tails.' },
  { id: 'pulse', name: 'Pulse', shortName: 'Pulse', description: 'Breathing pressure aura driven dynamically by velocity and aftertouch.' },
  { id: 'rain', name: 'Rain', shortName: 'Rain', description: 'Cascading rain streaks with bright heads and bottom-row splash ripples.' },
  { id: 'checker', name: 'Checker', shortName: 'Checkr', description: 'Geometric alternating checkerboard phase shockwaves with dual-hue contrast.' },
];

interface SparkParticle {
  vx: number;
  vy: number;
  hueOffset: number;
  seed: number;
  drag: number;
  lifeScale: number;
}

interface RainDrop {
  col: number;
  startRow: number;
  delaySec: number;
  speedScale: number;
  hueOffset: number;
  splashed: boolean;
}

interface ActiveRippleEvent {
  id: number;
  row: number;
  col: number;
  pattern: RipplePatternId;
  velocity: number; // 0..1
  aftertouch: number; // 0..1
  held: boolean;
  hue: number;
  createdAt: number;
  releasedAt: number | null;
  sparks?: SparkParticle[];
  drops?: RainDrop[];
  echoFired?: boolean;
}

function hsvToRgb(h: number, s: number, v: number): RGBColor {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, s));
  const val = Math.max(0, Math.min(1, v));
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  let r1 = 0, g1 = 0, b1 = 0;

  if (hue < 60) { r1 = c; g1 = x; b1 = 0; }
  else if (hue < 120) { r1 = x; g1 = c; b1 = 0; }
  else if (hue < 180) { r1 = 0; g1 = c; b1 = x; }
  else if (hue < 240) { r1 = 0; g1 = x; b1 = c; }
  else if (hue < 300) { r1 = x; g1 = 0; b1 = c; }
  else { r1 = c; g1 = 0; b1 = x; }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

function hsvToFloat(h: number, s: number, v: number): [number, number, number] {
  const hue = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = v - c;
  if (hue < 60) return [c + m, x + m, m];
  if (hue < 120) return [x + m, c + m, m];
  if (hue < 180) return [m, c + m, x + m];
  if (hue < 240) return [m, x + m, c + m];
  if (hue < 300) return [x + m, m, c + m];
  return [c + m, m, x + m];
}

export class LaunchpadRippleEngine {
  private events: ActiveRippleEvent[] = [];
  private nextId = 1;
  private heldKeys = new Map<string, number>();
  private lastRenderNow: number | null = null;
  // Persistent 8x8 floating-point RGB framebuffer for silky phosphor trails
  private trailBuf: Float32Array = new Float32Array(64 * 3);
  private hitHueStep = 0;

  public triggerPad(
    row: number,
    col: number,
    velocity127: number,
    settings: RippleSettings,
    now: number
  ): void {
    const velocity = Math.max(0.25, Math.min(1, velocity127 / 127));

    // Clean, musical hue progression per hit when auto-cycling
    let hue = settings.hue;
    if (settings.autoHueCycle) {
      hue = (settings.hue + this.hitHueStep * 43 + (col - 3.5) * 6) % 360;
      this.hitHueStep = (this.hitHueStep + 1) % 36;
    }

    let sparks: SparkParticle[] | undefined;
    if (settings.pattern === 'fireworks') {
      sparks = [];
      const count = 14 + Math.round(velocity * 8);
      for (let i = 0; i < count; i++) {
        const baseAngle = (i / count) * Math.PI * 2;
        const angle = baseAngle + (Math.random() - 0.5) * 0.28;
        const spd = 2.0 + Math.random() * 2.8 * (0.65 + velocity * 0.55);
        sparks.push({
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 0.35,
          hueOffset: (Math.random() - 0.5) * 65,
          seed: Math.random() * Math.PI * 2,
          drag: 0.75 + Math.random() * 0.55,
          lifeScale: 0.75 + Math.random() * 0.45,
        });
      }
    }

    let drops: RainDrop[] | undefined;
    if (settings.pattern === 'rain') {
      drops = [
        {
          col,
          startRow: 0,
          delaySec: 0,
          speedScale: 1.0,
          hueOffset: 0,
          splashed: false,
        },
      ];
      const extraDrops = 2 + Math.round(velocity * 3);
      for (let i = 0; i < extraDrops; i++) {
        const offset = Math.round((Math.random() - 0.5) * 6);
        const dropCol = Math.max(0, Math.min(7, col + (offset === 0 ? (i % 2 === 0 ? 1 : -1) : offset)));
        drops.push({
          col: dropCol,
          startRow: 0,
          delaySec: 0.06 + i * 0.08 + Math.random() * 0.06,
          speedScale: 0.8 + Math.random() * 0.45,
          hueOffset: (Math.random() - 0.5) * 40,
          splashed: false,
        });
      }
    }

    const id = this.nextId++;
    const ev: ActiveRippleEvent = {
      id,
      row,
      col,
      pattern: settings.pattern,
      velocity,
      aftertouch: 0,
      held: true,
      hue,
      createdAt: now,
      releasedAt: null,
      sparks,
      drops,
      echoFired: false,
    };

    this.heldKeys.set(`${row}:${col}`, id);
    this.events.push(ev);
    if (this.events.length > 28) {
      this.events.shift();
    }

    // Immediate hot-white origin strike stamp so even fast taps feel instant
    this.stampFloat(row, col, hue, 0.95 * velocity + 0.2, 0.65);
  }

  public releasePad(row: number, col: number, now: number): void {
    const key = `${row}:${col}`;
    const id = this.heldKeys.get(key);
    if (id !== undefined) {
      const ev = this.events.find((e) => e.id === id);
      if (ev) {
        ev.held = false;
        ev.releasedAt = now;
        // Release aftertouch burst on Ripple/Pulse when pressed hard
        if ((ev.pattern === 'ripple' || ev.pattern === 'pulse') && ev.aftertouch > 0.35 && !ev.echoFired) {
          ev.echoFired = true;
          this.events.push({
            id: this.nextId++,
            row: ev.row,
            col: ev.col,
            pattern: 'ripple',
            velocity: Math.min(1, 0.5 + ev.aftertouch * 0.5),
            aftertouch: 0,
            held: false,
            hue: (ev.hue + 40) % 360,
            createdAt: now,
            releasedAt: now,
          });
        }
      }
      this.heldKeys.delete(key);
    }
  }

  public updatePolyAftertouch(row: number, col: number, pressure127: number): void {
    const id = this.heldKeys.get(`${row}:${col}`);
    if (id !== undefined) {
      const ev = this.events.find((e) => e.id === id);
      if (ev) {
        ev.aftertouch = Math.max(0, Math.min(1, pressure127 / 127));
      }
    }
  }

  public updateChannelAftertouch(pressure127: number): void {
    const norm = Math.max(0, Math.min(1, pressure127 / 127));
    for (const ev of this.events) {
      if (ev.held) {
        ev.aftertouch = norm;
      }
    }
  }

  public clear(): void {
    this.events = [];
    this.heldKeys.clear();
    this.trailBuf.fill(0);
    this.lastRenderNow = null;
  }

  public getActiveCount(): number {
    return this.events.length;
  }

  private stampFloat(
    row: number,
    col: number,
    hue: number,
    intensity: number,
    whiteMix = 0
  ): void {
    if (row < 0 || row >= 8 || col < 0 || col >= 8 || intensity <= 0.008) return;
    const clamped = Math.min(1.0, intensity);
    const sat = Math.max(0, Math.min(1, 1 - whiteMix * 0.78));
    const [sr, sg, sb] = hsvToFloat(hue, sat, clamped);
    const idx = (row * 8 + col) * 3;
    // Soft-screen blend prevents harsh clipped white rectangles while keeping overlaps electric
    this.trailBuf[idx] = Math.min(1.0, Math.max(this.trailBuf[idx], sr) + Math.min(this.trailBuf[idx], sr) * 0.35);
    this.trailBuf[idx + 1] = Math.min(1.0, Math.max(this.trailBuf[idx + 1], sg) + Math.min(this.trailBuf[idx + 1], sg) * 0.35);
    this.trailBuf[idx + 2] = Math.min(1.0, Math.max(this.trailBuf[idx + 2], sb) + Math.min(this.trailBuf[idx + 2], sb) * 0.35);
  }

  private splatBilinear(
    py: number,
    px: number,
    hue: number,
    intensity: number,
    whiteMix = 0
  ): void {
    if (intensity <= 0.01) return;
    const x0 = Math.floor(px);
    const y0 = Math.floor(py);
    const fx = px - x0;
    const fy = py - y0;

    const w00 = (1 - fx) * (1 - fy);
    const w10 = fx * (1 - fy);
    const w01 = (1 - fx) * fy;
    const w11 = fx * fy;

    this.stampFloat(y0, x0, hue, intensity * w00, whiteMix);
    this.stampFloat(y0, x0 + 1, hue, intensity * w10, whiteMix);
    this.stampFloat(y0 + 1, x0, hue, intensity * w01, whiteMix);
    this.stampFloat(y0 + 1, x0 + 1, hue, intensity * w11, whiteMix);
  }

  public render(
    settings: RippleSettings,
    model: LaunchpadModelId,
    now: number,
    includeChromeControls = true
  ): VisualizerRenderOutput {
    const dt =
      this.lastRenderNow === null
        ? 1 / 60
        : Math.max(0.001, Math.min(0.05, (now - this.lastRenderNow) / 1000));
    this.lastRenderNow = now;

    // 1. Exponential phosphor decay across the persistent 8x8 framebuffer
    // trail=0.2 -> fast snappy fade; trail=1.15 -> rich glowing wake; trail=2.5 -> lush long trails
    const decayRate = 4.2 / Math.max(0.18, settings.trail);
    const decay = Math.exp(-dt * decayRate);
    for (let i = 0; i < this.trailBuf.length; i++) {
      const v = this.trailBuf[i] * decay;
      this.trailBuf[i] = v < 0.006 ? 0 : v;
    }

    const speed = settings.speed;

    // 2. Render each active event into the phosphor framebuffer
    const nextEvents: ActiveRippleEvent[] = [];

    for (const ev of this.events) {
      const ageSec = Math.max(0, (now - ev.createdAt) / 1000);
      const pressureBoost = 1 + ev.aftertouch * settings.aftertouchSensitivity * 0.65;
      const basePower = Math.min(1.0, (0.58 + ev.velocity * 0.42) * pressureBoost);

      let keep = false;

      switch (ev.pattern) {
        case 'ripple': {
          // Graceful expansion from origin to far corner (~1.0s at speed 1.0)
          const radius = ageSec * 5.2 * speed;
          const secondaryRadius = radius - 1.45;
          const sigma = 0.52 + ev.aftertouch * 0.16;
          const maxReach = 10.6;
          const distFade = Math.max(0, 1 - radius / maxReach);

          if (radius < maxReach + 1.2 || ev.held) {
            keep = true;

            // Crisp origin strike flash for first 120ms
            if (ageSec < 0.12) {
              const flash = (1 - ageSec / 0.12) * basePower;
              this.stampFloat(ev.row, ev.col, ev.hue, flash, 0.72 * flash);
            }

            // Held aftertouch core glow
            if (ev.held && ev.aftertouch > 0.05) {
              const holdGlow = Math.min(1, ev.aftertouch * settings.aftertouchSensitivity);
              this.stampFloat(ev.row, ev.col, (ev.hue + holdGlow * 35) % 360, holdGlow * 0.9, holdGlow * 0.45);
            }

            for (let r = 0; r < 8; r++) {
              for (let c = 0; c < 8; c++) {
                const dist = Math.hypot(c - ev.col, r - ev.row);
                // Primary razor-crisp Gaussian ring
                const d1 = dist - radius;
                const w1 = Math.exp(-(d1 * d1) / (2 * sigma * sigma));
                if (w1 > 0.06) {
                  const crestWhite = w1 > 0.72 ? (w1 - 0.72) * 1.9 : 0;
                  const ringHue = ev.hue + radius * 14;
                  this.stampFloat(r, c, ringHue, w1 * basePower * (0.45 + 0.55 * distFade), crestWhite * 0.55);
                }

                // Secondary trailing harmonic echo ring on medium/hard hits
                if ((ev.velocity > 0.45 || ev.aftertouch > 0.15) && secondaryRadius > 0) {
                  const d2 = dist - secondaryRadius;
                  const w2 = Math.exp(-(d2 * d2) / (2 * 0.45 * 0.45));
                  if (w2 > 0.08) {
                    const echoFade = Math.max(0, 1 - secondaryRadius / maxReach);
                    this.stampFloat(r, c, ev.hue + 38 + secondaryRadius * 12, w2 * basePower * 0.62 * echoFade, 0.08);
                  }
                }
              }
            }
          }
          break;
        }

        case 'cross': {
          const reach = ageSec * 8.6 * speed;
          const maxAxis = 8.2;
          if (reach < maxAxis + 0.8) {
            keep = true;
            const headPos = reach;
            const dirs: Array<[number, number]> = [
              [0, 1],
              [0, -1],
              [1, 0],
              [-1, 0],
            ];

            if (ageSec < 0.1) {
              this.stampFloat(ev.row, ev.col, ev.hue, 1.0, 0.85);
            }

            for (const [dr, dc] of dirs) {
              const py = ev.row + dr * headPos;
              const px = ev.col + dc * headPos;
              const fade = Math.max(0, 1 - headPos / (maxAxis + 1));
              this.splatBilinear(py, px, ev.hue + headPos * 16, basePower * (0.4 + 0.6 * fade), 0.45 * fade);
            }

            // Hard hits also throw sleek diagonal sparks
            if (ev.velocity > 0.72 || ev.aftertouch > 0.3) {
              const diagReach = reach * 0.72;
              const diagDirs: Array<[number, number]> = [
                [1, 1],
                [1, -1],
                [-1, 1],
                [-1, -1],
              ];
              for (const [dr, dc] of diagDirs) {
                const py = ev.row + dr * diagReach;
                const px = ev.col + dc * diagReach;
                const fade = Math.max(0, 1 - diagReach / 6.5);
                this.splatBilinear(py, px, ev.hue + 52 + diagReach * 18, basePower * 0.72 * fade, 0.25);
              }
            }
          }
          break;
        }

        case 'fireworks': {
          const sparks = ev.sparks ?? [];
          const maxAge = 1.35 / Math.max(0.5, speed * 0.7);
          if (ageSec < maxAge) {
            keep = true;

            if (ageSec < 0.09) {
              const flash = 1 - ageSec / 0.09;
              this.stampFloat(ev.row, ev.col, ev.hue, flash, 0.9);
            }

            for (const p of sparks) {
              const life = ageSec / (maxAge * p.lifeScale);
              if (life >= 1) continue;
              // Analytical drag motion for silky frame-rate-independent arcs
              const k = p.drag;
              const travel = (1 - Math.exp(-k * ageSec * speed)) / k;
              const px = ev.col + p.vx * travel;
              const py = ev.row + p.vy * travel + 1.45 * ageSec * ageSec;

              const twinkle = life > 0.55 ? 0.55 + 0.45 * Math.sin(ageSec * 30 + p.seed) : 1.0;
              const fade = Math.pow(1 - life, 0.9) * twinkle;
              const sparkHue = ev.hue + p.hueOffset + life * 45;
              const white = life < 0.25 ? (1 - life / 0.25) * 0.65 : 0.05;
              this.splatBilinear(py, px, sparkHue, basePower * fade * 1.15, white);
            }
          }
          break;
        }

        case 'wave': {
          const maxTime = 1.9 / Math.max(0.45, speed * 0.75);
          if (ageSec < maxTime) {
            keep = true;
            const envFade = Math.max(0, 1 - ageSec / maxTime);
            const frontRadius = ageSec * 6.8 * speed;

            for (let r = 0; r < 8; r++) {
              for (let c = 0; c < 8; c++) {
                const dist = Math.hypot(c - ev.col, r - ev.row);
                if (dist > frontRadius + 0.6) continue;
                const phase = dist * 1.45 - ageSec * 6.8 * speed;
                const crest = Math.pow(Math.max(0, Math.sin(phase)), 2.6);
                if (crest > 0.08) {
                  const waveHue = ev.hue + dist * 24 - ageSec * 55;
                  const distAtten = Math.max(0.28, 1 - dist / 11);
                  this.stampFloat(r, c, waveHue, crest * basePower * envFade * distAtten, crest * 0.35);
                }
              }
            }
          }
          break;
        }

        case 'spiral': {
          const maxTime = 1.55 / Math.max(0.45, speed * 0.8);
          if (ageSec < maxTime) {
            keep = true;
            const progress = ageSec / maxTime;
            const fade = Math.pow(1 - progress, 0.75);
            const arms = ev.velocity > 0.6 ? 2 : 1;
            const radius = 0.25 + ageSec * 4.4 * speed;
            const spinAngle = ageSec * 7.2 * speed;

            // Sample along each arm head slightly backwards for continuous comet glow
            for (let arm = 0; arm < arms; arm++) {
              const armOffset = (arm * Math.PI * 2) / arms;
              for (let step = 0; step < 3; step++) {
                const subAge = step * 0.015;
                const rSub = Math.max(0, radius - subAge * 4.4 * speed);
                const aSub = spinAngle + armOffset - subAge * 7.2 * speed;
                const px = ev.col + Math.cos(aSub) * rSub;
                const py = ev.row + Math.sin(aSub) * rSub;
                const cometHue = ev.hue + (aSub * 42) + arm * 120;
                const w = 1 - step * 0.22;
                this.splatBilinear(py, px, cometHue, basePower * fade * w * 1.15, step === 0 ? 0.42 : 0.08);
              }
            }
          }
          break;
        }

        case 'pulse': {
          const releaseAge = ev.releasedAt === null ? 0 : (now - ev.releasedAt) / 1000;
          if (ev.held || releaseAge < 0.75) {
            keep = true;
            const releaseFade = ev.held ? 1 : Math.pow(1 - releaseAge / 0.75, 1.3);
            const pressure = ev.aftertouch * settings.aftertouchSensitivity;
            const auraRadius = 1.5 + ev.velocity * 1.8 + pressure * 2.8;
            const pulseBeat = 0.78 + 0.22 * Math.sin(ageSec * (6 + pressure * 6) * speed);

            for (let r = 0; r < 8; r++) {
              for (let c = 0; c < 8; c++) {
                const dist = Math.hypot(c - ev.col, r - ev.row);
                if (dist > auraRadius + 0.8) continue;
                const norm = Math.max(0, 1 - dist / auraRadius);
                const shimmer = 0.7 + 0.3 * Math.sin(dist * 2.2 - ageSec * 6.5 * speed);
                const level = Math.pow(norm, 1.25) * pulseBeat * shimmer * basePower * releaseFade;
                if (level > 0.04) {
                  const pHue = ev.hue + pressure * 85 - dist * 12;
                  const white = dist < 0.6 ? 0.55 * (0.5 + pressure * 0.5) : 0.1 * pressure;
                  this.stampFloat(r, c, pHue, level, white);
                }
              }
            }
          }
          break;
        }

        case 'rain': {
          const drops = ev.drops ?? [];
          let anyAlive = false;
          for (const d of drops) {
            const localAge = ageSec - d.delaySec;
            if (localAge < 0) {
              anyAlive = true;
              continue;
            }
            const dropY = d.startRow + localAge * 6.2 * speed * d.speedScale;
            if (dropY <= 7.6) {
              anyAlive = true;
              const dropHue = ev.hue + d.hueOffset + dropY * 9;
              this.splatBilinear(dropY, d.col, dropHue, basePower * 1.1, 0.55);
            } else if (!d.splashed) {
              d.splashed = true;
              // Crisp splash burst when droplet hits the bottom row
              const splashHue = ev.hue + d.hueOffset + 45;
              this.stampFloat(7, d.col, splashHue, basePower * 1.0, 0.75);
              this.stampFloat(7, d.col - 1, splashHue, basePower * 0.75, 0.25);
              this.stampFloat(7, d.col + 1, splashHue, basePower * 0.75, 0.25);
              this.stampFloat(6, d.col, splashHue, basePower * 0.6, 0.2);
            }
          }
          if (anyAlive) keep = true;
          break;
        }

        case 'checker': {
          const radius = ageSec * 6.2 * speed;
          const maxReach = 10.6;
          if (radius < maxReach + 0.8) {
            keep = true;
            const phaseFlip = Math.floor(ageSec * 6 * speed) % 2;
            const sigma = 0.65;

            for (let r = 0; r < 8; r++) {
              for (let c = 0; c < 8; c++) {
                const manhattan = Math.abs(c - ev.col) + Math.abs(r - ev.row);
                const d = manhattan - radius;
                const w = Math.exp(-(d * d) / (2 * sigma * sigma));
                if (w > 0.08) {
                  const isEven = (r + c + phaseFlip) % 2 === 0;
                  const cHue = isEven ? ev.hue : ev.hue + 145;
                  const fade = Math.max(0.25, 1 - radius / maxReach);
                  this.stampFloat(r, c, cHue, w * basePower * fade * (isEven ? 1.0 : 0.85), w > 0.75 ? 0.35 : 0);
                }
              }
            }
          }
          break;
        }
      }

      if (keep) {
        nextEvents.push(ev);
      }
    }

    this.events = nextEvents;

    // 3. Convert persistent float framebuffer to final brightness-scaled RGB grid
    const grid: GridMatrix = Array.from({ length: 8 }, (_, r) =>
      Array.from({ length: 8 }, (__, c) => {
        const idx = (r * 8 + c) * 3;
        const fr = this.trailBuf[idx];
        const fg = this.trailBuf[idx + 1];
        const fb = this.trailBuf[idx + 2];
        if (fr <= 0.004 && fg <= 0.004 && fb <= 0.004) {
          return { r: 0, g: 0, b: 0 };
        }
        return {
          r: Math.min(255, Math.round(Math.pow(fr, 1.08) * settings.brightness * 255)),
          g: Math.min(255, Math.round(Math.pow(fg, 1.08) * settings.brightness * 255)),
          b: Math.min(255, Math.round(Math.pow(fb, 1.08) * settings.brightness * 255)),
        };
      })
    );

    // 4. Top row & right column live hardware indicators
    const topRow: RGBColor[] = Array.from({ length: 8 }, () => ({ r: 0, g: 0, b: 0 }));
    const rightCol: RGBColor[] = Array.from({ length: 8 }, () => ({ r: 0, g: 0, b: 0 }));

    if (includeChromeControls) {
      const activeIdx = RIPPLE_PATTERNS.findIndex((p) => p.id === settings.pattern);
      for (let i = 0; i < 8; i++) {
        if (i === activeIdx) {
          topRow[i] = hsvToRgb(settings.hue, 0.9, 0.98);
        } else {
          topRow[i] = { r: 22, g: 26, b: 36 };
        }
      }

      const hueCol = hsvToRgb(settings.hue, 0.95, 0.95);
      rightCol[0] = scaleRgb(hueCol, 0.95);
      rightCol[1] = scaleRgb(hueCol, 0.42);

      const speedNorm = (settings.speed - 0.3) / 2.2;
      rightCol[2] = { r: 16, g: Math.round(130 + speedNorm * 125), b: 255 };
      rightCol[3] = { r: 10, g: 48, b: 105 };

      const trailNorm = (settings.trail - 0.2) / 2.3;
      rightCol[4] = { r: 24, g: Math.round(145 + trailNorm * 110), b: 155 };
      rightCol[5] = { r: 12, g: 60, b: 64 };

      rightCol[6] = {
        r: Math.round(settings.brightness * 240),
        g: Math.round(settings.brightness * 240),
        b: Math.round(settings.brightness * 240),
      };
      rightCol[7] = { r: 52, g: 56, b: 68 };
    }

    if (model === 's') {
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          grid[r][c] = quantizeLaunchpadSRG(grid[r][c]);
        }
        topRow[r] = quantizeLaunchpadSRG(topRow[r]);
        rightCol[r] = quantizeLaunchpadSRG(rightCol[r]);
      }
    }

    return { grid, topRow, rightCol };
  }
}

function scaleRgb(c: RGBColor, factor: number): RGBColor {
  return {
    r: Math.round(c.r * factor),
    g: Math.round(c.g * factor),
    b: Math.round(c.b * factor),
  };
}

export function blendVisualizerOutputs(
  base: VisualizerRenderOutput,
  overlay: VisualizerRenderOutput
): VisualizerRenderOutput {
  // Screen-inspired blend preserves crisp dark backdrop and lets bright ripples cut vividly through audio bars
  const grid: GridMatrix = Array.from({ length: 8 }, (_, r) =>
    Array.from({ length: 8 }, (__, c) => {
      const b = base.grid[r][c];
      const o = overlay.grid[r][c];
      return {
        r: Math.min(255, Math.max(b.r, o.r) + Math.round(Math.min(b.r, o.r) * 0.45)),
        g: Math.min(255, Math.max(b.g, o.g) + Math.round(Math.min(b.g, o.g) * 0.45)),
        b: Math.min(255, Math.max(b.b, o.b) + Math.round(Math.min(b.b, o.b) * 0.45)),
      };
    })
  );
  return {
    grid,
    topRow: overlay.topRow,
    rightCol: overlay.rightCol,
  };
}
