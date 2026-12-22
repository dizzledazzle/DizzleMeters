import {
  AudioAnalysisFrame,
  GridMatrix,
  LaunchpadModelId,
  MarqueeSettings,
  RGBColor,
  VisualizerRenderOutput,
} from '../types/tabmeter';
import { quantizeLaunchpadSRG } from '../midi/launchpadMidi';

/**
 * Variable-width 7-row bitmap glyphs designed for maximum legibility
 * on an 8x8 Novation Launchpad LED matrix.
 * Each string is one row (row 0 = top, row 6 = bottom). '#' = lit LED.
 */
const GLYPHS: Record<string, string[]> = {
  ' ': ['  ', '  ', '  ', '  ', '  ', '  ', '  '],
  A: [
    ' ### ',
    '#   #',
    '#   #',
    '#####',
    '#   #',
    '#   #',
    '#   #',
  ],
  B: [
    '#### ',
    '#   #',
    '#   #',
    '#### ',
    '#   #',
    '#   #',
    '#### ',
  ],
  C: [
    ' ####',
    '#    ',
    '#    ',
    '#    ',
    '#    ',
    '#    ',
    ' ####',
  ],
  D: [
    '#### ',
    '#   #',
    '#   #',
    '#   #',
    '#   #',
    '#   #',
    '#### ',
  ],
  E: [
    '#####',
    '#    ',
    '#    ',
    '#### ',
    '#    ',
    '#    ',
    '#####',
  ],
  F: [
    '#####',
    '#    ',
    '#    ',
    '#### ',
    '#    ',
    '#    ',
    '#    ',
  ],
  G: [
    ' ####',
    '#    ',
    '#    ',
    '# ###',
    '#   #',
    '#   #',
    ' ####',
  ],
  H: [
    '#   #',
    '#   #',
    '#   #',
    '#####',
    '#   #',
    '#   #',
    '#   #',
  ],
  I: [
    '###',
    ' # ',
    ' # ',
    ' # ',
    ' # ',
    ' # ',
    '###',
  ],
  J: [
    '  ###',
    '   # ',
    '   # ',
    '   # ',
    '#  # ',
    '#  # ',
    ' ##  ',
  ],
  K: [
    '#   #',
    '#  # ',
    '# #  ',
    '##   ',
    '# #  ',
    '#  # ',
    '#   #',
  ],
  L: [
    '#    ',
    '#    ',
    '#    ',
    '#    ',
    '#    ',
    '#    ',
    '#####',
  ],
  M: [
    '#   #',
    '## ##',
    '# # #',
    '# # #',
    '#   #',
    '#   #',
    '#   #',
  ],
  N: [
    '#   #',
    '##  #',
    '# # #',
    '#  ##',
    '#   #',
    '#   #',
    '#   #',
  ],
  O: [
    ' ### ',
    '#   #',
    '#   #',
    '#   #',
    '#   #',
    '#   #',
    ' ### ',
  ],
  P: [
    '#### ',
    '#   #',
    '#   #',
    '#### ',
    '#    ',
    '#    ',
    '#    ',
  ],
  Q: [
    ' ### ',
    '#   #',
    '#   #',
    '#   #',
    '# # #',
    '#  # ',
    ' ## #',
  ],
  R: [
    '#### ',
    '#   #',
    '#   #',
    '#### ',
    '# #  ',
    '#  # ',
    '#   #',
  ],
  S: [
    ' ####',
    '#    ',
    '#    ',
    ' ### ',
    '    #',
    '    #',
    '#### ',
  ],
  T: [
    '#####',
    '  #  ',
    '  #  ',
    '  #  ',
    '  #  ',
    '  #  ',
    '  #  ',
  ],
  U: [
    '#   #',
    '#   #',
    '#   #',
    '#   #',
    '#   #',
    '#   #',
    ' ### ',
  ],
  V: [
    '#   #',
    '#   #',
    '#   #',
    '#   #',
    '#   #',
    ' # # ',
    '  #  ',
  ],
  W: [
    '#   #',
    '#   #',
    '#   #',
    '# # #',
    '# # #',
    '## ##',
    '#   #',
  ],
  X: [
    '#   #',
    '#   #',
    ' # # ',
    '  #  ',
    ' # # ',
    '#   #',
    '#   #',
  ],
  Y: [
    '#   #',
    '#   #',
    ' # # ',
    '  #  ',
    '  #  ',
    '  #  ',
    '  #  ',
  ],
  Z: [
    '#####',
    '    #',
    '   # ',
    '  #  ',
    ' #   ',
    '#    ',
    '#####',
  ],
  '0': [
    ' ### ',
    '#  ##',
    '# # #',
    '# # #',
    '##  #',
    '#   #',
    ' ### ',
  ],
  '1': [
    ' # ',
    '## ',
    ' # ',
    ' # ',
    ' # ',
    ' # ',
    '###',
  ],
  '2': [
    ' ### ',
    '#   #',
    '    #',
    '  ## ',
    ' #   ',
    '#    ',
    '#####',
  ],
  '3': [
    '#### ',
    '    #',
    '    #',
    ' ### ',
    '    #',
    '    #',
    '#### ',
  ],
  '4': [
    '   # ',
    '  ## ',
    ' # # ',
    '#  # ',
    '#####',
    '   # ',
    '   # ',
  ],
  '5': [
    '#####',
    '#    ',
    '#    ',
    '#### ',
    '    #',
    '    #',
    '#### ',
  ],
  '6': [
    ' ### ',
    '#    ',
    '#    ',
    '#### ',
    '#   #',
    '#   #',
    ' ### ',
  ],
  '7': [
    '#####',
    '    #',
    '   # ',
    '  #  ',
    ' #   ',
    ' #   ',
    ' #   ',
  ],
  '8': [
    ' ### ',
    '#   #',
    '#   #',
    ' ### ',
    '#   #',
    '#   #',
    ' ### ',
  ],
  '9': [
    ' ### ',
    '#   #',
    '#   #',
    ' ####',
    '    #',
    '    #',
    ' ### ',
  ],
  '!': [
    '#',
    '#',
    '#',
    '#',
    '#',
    ' ',
    '#',
  ],
  '?': [
    ' ### ',
    '#   #',
    '    #',
    '  ## ',
    '  #  ',
    '     ',
    '  #  ',
  ],
  '.': [
    ' ',
    ' ',
    ' ',
    ' ',
    ' ',
    ' ',
    '#',
  ],
  ',': [
    '  ',
    '  ',
    '  ',
    '  ',
    '  ',
    ' #',
    '# ',
  ],
  ':': [
    ' ',
    ' ',
    '#',
    ' ',
    ' ',
    '#',
    ' ',
  ],
  ';': [
    '  ',
    '  ',
    ' #',
    '  ',
    '  ',
    ' #',
    '# ',
  ],
  '-': [
    '    ',
    '    ',
    '    ',
    '####',
    '    ',
    '    ',
    '    ',
  ],
  '_': [
    '    ',
    '    ',
    '    ',
    '    ',
    '    ',
    '    ',
    '####',
  ],
  '+': [
    '     ',
    '  #  ',
    '  #  ',
    '#####',
    '  #  ',
    '  #  ',
    '     ',
  ],
  '=': [
    '    ',
    '    ',
    '####',
    '    ',
    '####',
    '    ',
    '    ',
  ],
  '/': [
    '    #',
    '   # ',
    '   # ',
    '  #  ',
    ' #   ',
    ' #   ',
    '#    ',
  ],
  '\\': [
    '#    ',
    ' #   ',
    ' #   ',
    '  #  ',
    '   # ',
    '   # ',
    '    #',
  ],
  '(': [
    ' #',
    '# ',
    '# ',
    '# ',
    '# ',
    '# ',
    ' #',
  ],
  ')': [
    '# ',
    ' #',
    ' #',
    ' #',
    ' #',
    ' #',
    '# ',
  ],
  '[': [
    '##',
    '# ',
    '# ',
    '# ',
    '# ',
    '# ',
    '##',
  ],
  ']': [
    '##',
    ' #',
    ' #',
    ' #',
    ' #',
    ' #',
    '##',
  ],
  "'": [
    '#',
    '#',
    ' ',
    ' ',
    ' ',
    ' ',
    ' ',
  ],
  '"': [
    '# #',
    '# #',
    '   ',
    '   ',
    '   ',
    '   ',
    '   ',
  ],
  '#': [
    ' # # ',
    '#####',
    ' # # ',
    ' # # ',
    '#####',
    ' # # ',
    '     ',
  ],
  '$': [
    '  #  ',
    ' ####',
    '# #  ',
    ' ### ',
    '  # #',
    '#### ',
    '  #  ',
  ],
  '%': [
    '##  #',
    '## # ',
    '  #  ',
    '  #  ',
    ' # ##',
    '#  ##',
    '     ',
  ],
  '&': [
    ' ##  ',
    '#  # ',
    '# #  ',
    ' ##  ',
    '#  ##',
    '#  # ',
    ' ## #',
  ],
  '*': [
    '     ',
    '# # #',
    ' ### ',
    '#####',
    ' ### ',
    '# # #',
    '     ',
  ],
  '@': [
    ' ### ',
    '#   #',
    '# ###',
    '# # #',
    '# ###',
    '#    ',
    ' ####',
  ],
  '<': [
    '   #',
    '  # ',
    ' #  ',
    '#   ',
    ' #  ',
    '  # ',
    '   #',
  ],
  '>': [
    '#   ',
    ' #  ',
    '  # ',
    '   #',
    '  # ',
    ' #  ',
    '#   ',
  ],
  '^': [
    '  #  ',
    ' # # ',
    '#   #',
    '     ',
    '     ',
    '     ',
    '     ',
  ],
  '~': [
    '     ',
    '     ',
    ' ## #',
    '#  # ',
    '     ',
    '     ',
    '     ',
  ],
  '|': [
    '#',
    '#',
    '#',
    '#',
    '#',
    '#',
    '#',
  ],
  // Expressive Launchpad marquee icons
  '♥': [
    '     ',
    ' # # ',
    '#####',
    '#####',
    ' ### ',
    '  #  ',
    '     ',
  ],
  '★': [
    '  #  ',
    '  #  ',
    '#####',
    ' ### ',
    ' # # ',
    '#   #',
    '     ',
  ],
  '♪': [
    '  ## ',
    '  # #',
    '  #  ',
    '  #  ',
    ' ##  ',
    '###  ',
    ' #   ',
  ],
  '→': [
    '     ',
    '  #  ',
    '   # ',
    '#####',
    '   # ',
    '  #  ',
    '     ',
  ],
  '←': [
    '     ',
    '  #  ',
    ' #   ',
    '#####',
    ' #   ',
    '  #  ',
    '     ',
  ],
  '☺': [
    ' ### ',
    '#   #',
    '# # #',
    '     ',
    '#   #',
    ' ### ',
    '     ',
  ],
  '◆': [
    '  #  ',
    ' ### ',
    '#####',
    ' ### ',
    '  #  ',
    '     ',
    '     ',
  ],
};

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

function lerpHue(h1: number, h2: number, t: number): number {
  let diff = ((h2 - h1 + 540) % 360) - 180;
  return (h1 + diff * t + 360) % 360;
}

export const MARQUEE_SYMBOLS = ['♥', '★', '♪', '→', '←', '☺', '◆'] as const;

export const MARQUEE_PRESETS = [
  { label: 'DIZZLEMETERS', text: 'DIZZLEMETERS' },
  { label: 'LIVE NOW', text: 'LIVE NOW ★' },
  { label: 'DROP INCOMING', text: 'DROP INCOMING ♪' },
  { label: 'BPM CHECK', text: 'BPM CHECK →' },
] as const;

export class LaunchpadMarqueeEngine {
  private cachedKey = '';
  // Column-major bitmap: each column is a 7-bit mask (bit 0 = row 0 top .. bit 6 = row 6 bottom)
  private columns: number[] = [];
  private textWidth = 0;
  private scrollPos = 0;
  private bounceDir = 1;
  private lastNow: number | null = null;
  private rainbowPhase = 0;

  private ensureBitmap(text: string, gapCols: number): void {
    const cleanText = text.length > 0 ? text : ' ';
    const key = `${cleanText}__${gapCols}`;
    if (key === this.cachedKey) return;
    this.cachedKey = key;

    const cols: number[] = [];
    // Split on Unicode code points so icons like ♪ and ♥ stay intact
    const chars = Array.from(cleanText);

    chars.forEach((rawChar, idx) => {
      const ch = rawChar.toUpperCase();
      const glyph = GLYPHS[ch] ?? GLYPHS[rawChar] ?? GLYPHS[' '];
      const w = glyph[0].length;
      for (let x = 0; x < w; x++) {
        let mask = 0;
        for (let y = 0; y < 7; y++) {
          if (glyph[y][x] === '#') {
            mask |= 1 << y;
          }
        }
        cols.push(mask);
      }
      // 1 blank spacer column between characters
      if (idx < chars.length - 1) {
        cols.push(0);
      }
    });

    this.textWidth = cols.length;

    // Append trailing loop gap
    const clampedGap = Math.max(1, Math.min(12, Math.round(gapCols)));
    for (let g = 0; g < clampedGap; g++) {
      cols.push(0);
    }

    this.columns = cols;
    // Wrap scroll position safely inside new loop width
    if (this.columns.length > 0) {
      this.scrollPos = ((this.scrollPos % this.columns.length) + this.columns.length) % this.columns.length;
    } else {
      this.scrollPos = 0;
    }
  }

  public restart(): void {
    this.scrollPos = 0;
    this.bounceDir = 1;
  }

  public jumpToProgress(fraction: number): void {
    const total = this.columns.length;
    if (total <= 0) return;
    const clamped = Math.max(0, Math.min(0.999, fraction));
    this.scrollPos = clamped * total;
  }

  private sampleColumnIntensity(colIdxFloat: number, row: number, wrap: boolean, smooth: boolean): number {
    if (row < 0 || row >= 7) return 0; // Keep row 7 clear as crisp bottom margin
    const total = this.columns.length;
    if (total === 0) return 0;

    const getBit = (idx: number): number => {
      if (wrap) {
        const wrapped = ((idx % total) + total) % total;
        return (this.columns[wrapped] >> row) & 1;
      }
      if (idx < 0 || idx >= total) return 0;
      return (this.columns[idx] >> row) & 1;
    };

    if (!smooth) {
      return getBit(Math.floor(colIdxFloat));
    }

    const base = Math.floor(colIdxFloat);
    const frac = colIdxFloat - base;
    const a = getBit(base);
    const b = getBit(base + 1);
    return a * (1 - frac) + b * frac;
  }

  public render(
    settings: MarqueeSettings,
    model: LaunchpadModelId,
    now: number,
    audioFrame?: AudioAnalysisFrame
  ): VisualizerRenderOutput {
    this.ensureBitmap(settings.text, settings.gapCols);

    const dt = this.lastNow === null ? 0 : Math.min(0.08, Math.max(0, (now - this.lastNow) / 1000));
    this.lastNow = now;

    const total = Math.max(1, this.columns.length);
    const maxBounce = Math.max(0, this.textWidth - 8);

    if (!settings.paused) {
      const delta = settings.speed * dt;
      this.rainbowPhase = (this.rainbowPhase + dt * (28 + settings.speed * 4)) % 360;

      if (settings.direction === 'left') {
        this.scrollPos = (this.scrollPos + delta) % total;
      } else if (settings.direction === 'right') {
        this.scrollPos = (this.scrollPos - delta + total) % total;
      } else if (settings.direction === 'bounce') {
        if (maxBounce <= 0.1) {
          this.scrollPos = 0;
        } else {
          this.scrollPos += this.bounceDir * delta;
          if (this.scrollPos >= maxBounce) {
            this.scrollPos = maxBounce;
            this.bounceDir = -1;
          } else if (this.scrollPos <= 0) {
            this.scrollPos = 0;
            this.bounceDir = 1;
          }
        }
      }
    }

    const isStatic = settings.direction === 'static';
    const isBounce = settings.direction === 'bounce';
    const wrap = !isStatic && !isBounce;
    const centerOffset = (this.textWidth - 8) / 2;

    const bgColor = settings.bgEnabled
      ? hsvToRgb(settings.bgHue, 0.85, Math.min(0.5, settings.bgOpacity) * settings.brightness)
      : { r: 0, g: 0, b: 0 };

    const audioPulse = audioFrame
      ? Math.min(1, audioFrame.bassEnergy * 0.75 + audioFrame.transient * 0.55)
      : 0;
    const audioHigh = audioFrame ? audioFrame.highEnergy : 0;

    const grid: GridMatrix = Array.from({ length: 8 }, () =>
      Array.from({ length: 8 }, () => ({ r: 0, g: 0, b: 0 }))
    );

    const effectiveScroll =
      settings.smoothScroll && !isStatic ? this.scrollPos : Math.round(this.scrollPos);

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        let sampleX: number;
        if (isStatic) {
          sampleX = Math.round(centerOffset) + c;
        } else if (isBounce) {
          sampleX = maxBounce <= 0.1 ? Math.round(centerOffset) + c : effectiveScroll + c;
        } else {
          sampleX = effectiveScroll + c;
        }

        const intensity = this.sampleColumnIntensity(
          sampleX,
          r,
          wrap,
          settings.smoothScroll && !isStatic
        );

        let color: RGBColor;
        if (intensity <= 0.01) {
          color = { ...bgColor };
        } else {
          let hue = settings.textHue;
          let sat = 0.92;
          let val = settings.brightness;

          if (settings.colorMode === 'rainbow') {
            hue = (this.rainbowPhase + c * 28 + r * 8) % 360;
            sat = 0.95;
          } else if (settings.colorMode === 'gradient') {
            const t = (c / 7) * 0.65 + (r / 6) * 0.35;
            hue = lerpHue(settings.textHue, settings.secondaryHue, Math.max(0, Math.min(1, t)));
            sat = 0.92;
          } else if (settings.colorMode === 'audio_reactive') {
            hue = (settings.textHue + audioHigh * 60 + (c - 3.5) * 4) % 360;
            sat = Math.max(0.55, 0.95 - audioPulse * 0.35);
            val = settings.brightness * (0.68 + audioPulse * 0.55);
          }

          const fg = hsvToRgb(hue, sat, Math.min(1, val) * intensity);
          color = {
            r: Math.min(255, Math.round(bgColor.r * (1 - intensity) + fg.r)),
            g: Math.min(255, Math.round(bgColor.g * (1 - intensity) + fg.g)),
            b: Math.min(255, Math.round(bgColor.b * (1 - intensity) + fg.b)),
          };
        }

        grid[r][c] = model === 's' ? quantizeLaunchpadSRG(color) : color;
      }
    }

    // Top row: glowing scrubbable scroll progress bar
    const progress =
      isStatic
        ? 0.5
        : isBounce && maxBounce > 0
        ? this.scrollPos / maxBounce
        : ((this.scrollPos % total) + total) % total / total;
    const progressIdx = progress * 7;

    const topRow: RGBColor[] = Array.from({ length: 8 }, (_, c) => {
      const dist = Math.abs(c - progressIdx);
      const glow = Math.max(0.08, 1 - dist * 0.55);
      const hue = settings.colorMode === 'rainbow' ? (this.rainbowPhase + c * 32) % 360 : settings.textHue;
      const col = hsvToRgb(hue, 0.9, glow * settings.brightness * (dist < 0.7 ? 1 : 0.45));
      return model === 's' ? quantizeLaunchpadSRG(col) : col;
    });

    // Right column: subtle status colors for Play/Pause, Restart, Speed, Hue, Brightness
    const rightCol: RGBColor[] = Array.from({ length: 8 }, (_, r) => {
      let col: RGBColor;
      if (r === 0) {
        // Play/Pause indicator (amber when paused, cyan when playing)
        col = settings.paused
          ? hsvToRgb(36, 0.95, 0.85 * settings.brightness)
          : hsvToRgb(192, 0.9, 0.7 * settings.brightness);
      } else if (r === 1) {
        // Restart
        col = hsvToRgb(200, 0.65, 0.45 * settings.brightness);
      } else if (r === 2 || r === 3) {
        // Speed +/-
        col = hsvToRgb(145, 0.8, 0.38 * settings.brightness);
      } else if (r === 4 || r === 5) {
        // Hue +/-
        col = hsvToRgb(settings.textHue, 0.95, 0.6 * settings.brightness);
      } else {
        // Brightness +/-
        col = hsvToRgb(48, 0.75, 0.4 * settings.brightness);
      }
      return model === 's' ? quantizeLaunchpadSRG(col) : col;
    });

    return { grid, topRow, rightCol };
  }
}

/**
 * Composites marquee text cleanly on top of an audio visualizer frame,
 * gently dimming the audio backdrop behind lit glyph pixels so text stays crisp.
 */
export function compositeMarqueeOverAudio(
  audioOut: VisualizerRenderOutput,
  marqueeOut: VisualizerRenderOutput
): VisualizerRenderOutput {
  const grid: GridMatrix = Array.from({ length: 8 }, (_, r) =>
    Array.from({ length: 8 }, (__, c) => {
      const m = marqueeOut.grid[r][c];
      const a = audioOut.grid[r][c];
      const mLum = Math.max(m.r, m.g, m.b);
      if (mLum > 22) {
        // Keep text bright and crisp over softened backdrop
        return {
          r: Math.min(255, Math.round(m.r + a.r * 0.14)),
          g: Math.min(255, Math.round(m.g + a.g * 0.14)),
          b: Math.min(255, Math.round(m.b + a.b * 0.14)),
        };
      }
      return {
        r: Math.round(a.r * 0.42),
        g: Math.round(a.g * 0.42),
        b: Math.round(a.b * 0.42),
      };
    })
  );

  return {
    grid,
    topRow: marqueeOut.topRow,
    rightCol: marqueeOut.rightCol,
  };
}
