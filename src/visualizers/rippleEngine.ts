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
  { id: 'ripple', name: 'Ripple', shortName: 'Ripple', description: 'Expanding concentric rings radiating from each hit pad.' },
  { id: 'cross', name: 'Cross', shortName: 'Cross', description: 'Orthogonal laser beams shooting along the pad row and column.' },
  { id: 'fireworks', name: 'Fireworks', shortName: 'Firewk', description: 'Radial particle bursts with gravity drift and ember shimmer.' },
  { id: 'wave', name: 'Wave', shortName: 'Wave', description: 'Directional interference waves sweeping outward across the grid.' },
  { id: 'spiral', name: 'Spiral', shortName: 'Spiral', description: 'Rotating spiral vortex anchored around the pressed coordinate.' },
  { id: 'pulse', name: 'Pulse', shortName: 'Pulse', description: 'Held pressure aura driven directly by velocity and aftertouch.' },
  { id: 'rain', name: 'Rain', shortName: 'Rain', description: 'Cascading vertical LED trails triggered by pad strikes.' },
  { id: 'checker', name: 'Checker', shortName: 'Checkr', description: 'Alternating checkerboard phase shockwaves expanding outward.' },
];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hueOffset: number;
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
  particles?: Particle[];
}

function hslToRgb(h: number, s: number, l: number): RGBColor {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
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

export class LaunchpadRippleEngine {
  private events: ActiveRippleEvent[] = [];
  private nextId = 1;
  private heldKeys = new Map<string, number>(); // "r:c" -> eventId

  public triggerPad(
    row: number,
    col: number,
    velocity127: number,
    settings: RippleSettings,
    now: number
  ): void {
    const velocity = Math.max(0.15, Math.min(1, velocity127 / 127));
    const hue = settings.autoHueCycle
      ? (settings.hue + (row * 18 + col * 24 + (now * 0.04)) % 360) % 360
      : (settings.hue + (col - 3.5) * 8) % 360;

    let particles: Particle[] | undefined;
    if (settings.pattern === 'fireworks') {
      particles = [];
      const count = 12;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const speed = 2.4 + Math.random() * 3.8 * velocity;
        particles.push({
          x: col,
          y: row,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          hueOffset: (Math.random() - 0.5) * 55,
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
      particles,
    };

    this.heldKeys.set(`${row}:${col}`, id);
    this.events.push(ev);
    if (this.events.length > 32) {
      this.events.shift();
    }
  }

  public releasePad(row: number, col: number, now: number): void {
    const key = `${row}:${col}`;
    const id = this.heldKeys.get(key);
    if (id !== undefined) {
      const ev = this.events.find((e) => e.id === id);
      if (ev) {
        ev.held = false;
        ev.releasedAt = now;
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
  }

  public getActiveCount(): number {
    return this.events.length;
  }

  public render(
    settings: RippleSettings,
    model: LaunchpadModelId,
    now: number,
    includeChromeControls = true
  ): VisualizerRenderOutput {
    const grid: GridMatrix = Array.from({ length: 8 }, () =>
      Array.from({ length: 8 }, () => ({ r: 0, g: 0, b: 0 }))
    );

    const maxLifetimeMs = Math.max(550, settings.trail * 1350);
    // Prune expired events (keep held Pulse/Ripple alive until released + decay)
    this.events = this.events.filter((ev) => {
      if (ev.held && (ev.pattern === 'pulse' || ev.aftertouch > 0.05)) return true;
      const refTime = ev.held ? ev.createdAt : Math.max(ev.createdAt, ev.releasedAt ?? ev.createdAt);
      return now - refTime < maxLifetimeMs;
    });

    for (const ev of this.events) {
      const ageSec = (now - ev.createdAt) / 1000;
      const decayAnchor = ev.held ? ev.createdAt : ev.releasedAt ?? ev.createdAt;
      const decayProgress = Math.max(0, Math.min(1, (now - decayAnchor) / (maxLifetimeMs / 1000)));
      const lifeFade = ev.held && ev.pattern === 'pulse'
        ? 1
        : Math.pow(1 - decayProgress, 1.35);

      const pressureBoost = 1 + ev.aftertouch * settings.aftertouchSensitivity * 0.9;
      const power = Math.min(1.4, (0.45 + ev.velocity * 0.65) * pressureBoost) * lifeFade;
      const speed = settings.speed;

      if (ev.pattern === 'fireworks' && ev.particles) {
        for (const p of ev.particles) {
          const px = ev.col + p.vx * ageSec * speed;
          const py = ev.row + p.vy * ageSec * speed + 1.9 * ageSec * ageSec;
          const gx = Math.round(px);
          const gy = Math.round(py);
          if (gx >= 0 && gx < 8 && gy >= 0 && gy < 8) {
            const distErr = Math.hypot(px - gx, py - gy);
            const intensity = Math.max(0, (1 - distErr * 0.9) * power * settings.brightness);
            if (intensity > 0.03) {
              const colRgb = hslToRgb(ev.hue + p.hueOffset + ageSec * 40, 0.95, 0.55);
              addColor(grid[gy][gx], colRgb, intensity);
            }
          }
        }
        // Center flash
        if (ageSec < 0.25) {
          const flash = (1 - ageSec / 0.25) * ev.velocity * settings.brightness;
          addColor(grid[ev.row][ev.col], { r: 255, g: 245, b: 220 }, flash);
        }
        continue;
      }

      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const dx = c - ev.col;
          const dy = r - ev.row;
          const dist = Math.hypot(dx, dy);
          let intensity = 0;
          let hueShift = dist * 16;

          switch (ev.pattern) {
            case 'ripple': {
              const radius = ageSec * 7.5 * speed;
              const ringDist = Math.abs(dist - radius);
              const thickness = 1.25 + ev.aftertouch * 1.1;
              intensity = Math.max(0, 1 - ringDist / thickness);
              break;
            }
            case 'cross': {
              const reach = ageSec * 9.5 * speed;
              const onAxis = r === ev.row || c === ev.col;
              if (onAxis) {
                const axisDist = Math.abs(dx) + Math.abs(dy);
                const headDist = Math.abs(axisDist - reach);
                intensity = axisDist <= reach + 0.5 ? Math.max(0.25, 1 - headDist / 2.2) : 0;
              }
              break;
            }
            case 'wave': {
              const phase = dist * 1.15 - ageSec * 8.5 * speed;
              intensity = Math.max(0, Math.sin(phase) * 0.5 + 0.5) * Math.max(0, 1 - dist / 9);
              hueShift = phase * 18;
              break;
            }
            case 'spiral': {
              const angle = Math.atan2(dy, dx);
              const radius = ageSec * 6.5 * speed;
              const spiralPhase = Math.sin(angle * 2 + dist * 1.1 - ageSec * 9 * speed);
              const envelope = dist <= radius + 1.4 ? Math.max(0, 1 - Math.abs(dist - radius * 0.6) / 4.2) : 0;
              intensity = Math.max(0, spiralPhase * 0.5 + 0.5) * envelope;
              hueShift = (angle * 57.3 + dist * 22);
              break;
            }
            case 'pulse': {
              const auraRadius = 1.4 + (ev.velocity * 2.2 + ev.aftertouch * 3.2) * settings.aftertouchSensitivity;
              const breath = 0.85 + 0.15 * Math.sin(ageSec * 7 * speed);
              intensity = Math.max(0, (1 - dist / Math.max(1.2, auraRadius)) * breath);
              hueShift = ev.aftertouch * 90 + dist * 12;
              break;
            }
            case 'rain': {
              if (Math.abs(dx) <= 1) {
                const dropY = ev.row + ageSec * 6.5 * speed + (dx !== 0 ? -0.9 : 0);
                const trailDist = dropY - r;
                if (trailDist >= 0 && trailDist < 3.4) {
                  intensity = (1 - trailDist / 3.4) * (dx === 0 ? 1 : 0.45);
                }
              }
              hueShift = r * 14;
              break;
            }
            case 'checker': {
              const radius = ageSec * 8.0 * speed;
              const isOdd = (Math.abs(dx) + Math.abs(dy)) % 2 === 0;
              const waveBand = Math.abs(dist - radius);
              if (waveBand < 2.2 && (isOdd || waveBand < 0.8)) {
                intensity = Math.max(0, 1 - waveBand / 2.2);
              }
              hueShift = isOdd ? 0 : 45;
              break;
            }
          }

          const finalLevel = Math.min(1, intensity * power * settings.brightness);
          if (finalLevel > 0.02) {
            const colRgb = hslToRgb(ev.hue + hueShift, 0.92, 0.52);
            addColor(grid[r][c], colRgb, finalLevel);
          }
        }
      }
    }

    // Top row & right column hardware controls (matches Launchpad X Ripple layout)
    const topRow: RGBColor[] = Array.from({ length: 8 }, () => ({ r: 0, g: 0, b: 0 }));
    const rightCol: RGBColor[] = Array.from({ length: 8 }, () => ({ r: 0, g: 0, b: 0 }));

    if (includeChromeControls) {
      const activeIdx = RIPPLE_PATTERNS.findIndex((p) => p.id === settings.pattern);
      for (let i = 0; i < 8; i++) {
        if (i === activeIdx) {
          topRow[i] = hslToRgb(settings.hue, 0.95, 0.56);
        } else {
          topRow[i] = { r: 18, g: 22, b: 30 };
        }
      }

      // Right column parameter indicators:
      // 0-1: Hue (+/-), 2-3: Speed (+/-), 4-5: Trail (+/-), 6-7: Brightness (+/-)
      const hueCol = hslToRgb(settings.hue, 0.95, 0.5);
      rightCol[0] = scaleRgb(hueCol, 0.85);
      rightCol[1] = scaleRgb(hueCol, 0.4);

      const speedNorm = (settings.speed - 0.3) / 2.2;
      rightCol[2] = { r: 20, g: Math.round(110 + speedNorm * 130), b: 230 };
      rightCol[3] = { r: 12, g: 45, b: 95 };

      const trailNorm = (settings.trail - 0.2) / 2.3;
      rightCol[4] = { r: 30, g: Math.round(130 + trailNorm * 120), b: 120 };
      rightCol[5] = { r: 15, g: 55, b: 50 };

      rightCol[6] = {
        r: Math.round(settings.brightness * 220),
        g: Math.round(settings.brightness * 220),
        b: Math.round(settings.brightness * 220),
      };
      rightCol[7] = { r: 45, g: 45, b: 55 };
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

function addColor(target: RGBColor, src: RGBColor, weight: number): void {
  target.r = Math.min(255, target.r + Math.round(src.r * weight));
  target.g = Math.min(255, target.g + Math.round(src.g * weight));
  target.b = Math.min(255, target.b + Math.round(src.b * weight));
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
  const grid: GridMatrix = Array.from({ length: 8 }, (_, r) =>
    Array.from({ length: 8 }, (__, c) => ({
      r: Math.min(255, base.grid[r][c].r + overlay.grid[r][c].r),
      g: Math.min(255, base.grid[r][c].g + overlay.grid[r][c].g),
      b: Math.min(255, base.grid[r][c].b + overlay.grid[r][c].b),
    }))
  );
  return {
    grid,
    topRow: overlay.topRow,
    rightCol: overlay.rightCol,
  };
}
