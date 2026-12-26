import React, { useImperativeHandle, useRef, forwardRef } from 'react';
import { LAUNCHPAD_PROFILES } from '../midi/launchpadMidi';
import { LaunchpadModelId, RGBColor, StudioEngineMode, VisualizerRenderOutput } from '../types/tabmeter';
import { BrandLogo } from './BrandLogo';

export interface LaunchpadGridHandle {
  applyFrame: (output: VisualizerRenderOutput, pressedKeys?: Set<string>) => void;
}

interface LaunchpadGridProps {
  model: LaunchpadModelId;
  engineMode: StudioEngineMode;
  onPadPointer?: (row: number, col: number, pressed: boolean) => void;
  onTopButtonClick?: (col: number) => void;
  onSideButtonClick?: (row: number) => void;
}

function rgbToStyle(c: RGBColor): { bg: string; glow: string } {
  const maxVal = Math.max(c.r, c.g, c.b);
  if (maxVal <= 10) {
    return {
      bg: `rgb(${18 + c.r}, ${21 + c.g}, ${28 + c.b})`,
      glow: 'inset 0 1px 0 rgba(255,255,255,0.05), inset 0 -2px 5px rgba(0,0,0,0.55)',
    };
  }
  const norm = maxVal / 255;
  const outerAlpha = Math.min(0.72, norm * 0.68);
  const innerAlpha = Math.min(0.9, norm * 0.85);
  const centerBloom = Math.min(0.45, norm * 0.42);
  return {
    bg: `rgb(${c.r}, ${c.g}, ${c.b})`,
    glow: `0 0 ${Math.round(8 + norm * 16)}px rgba(${c.r}, ${c.g}, ${c.b}, ${outerAlpha.toFixed(2)}), 0 0 4px rgba(${c.r}, ${c.g}, ${c.b}, ${innerAlpha.toFixed(2)}), inset 0 0 12px rgba(255,255,255,${centerBloom.toFixed(2)})`,
  };
}

const TOP_LABELS_AUDIO = ['▲', '▼', '◀', '▶', 'Sess', 'Drum', 'Keys', 'User'];
const TOP_LABELS_RIPPLE = ['Rpl', 'Crs', 'Frw', 'Wav', 'Spr', 'Pls', 'Rain', 'Chk'];
const TOP_LABELS_MARQUEE = ['1', '2', '3', '4', '5', '6', '7', '8'];
const TOP_LABELS_LIGHTSHOW = ['Plsm', 'Mtrx', 'Fire', 'Aura', 'Brth', 'Swep', 'Star', 'Snak'];
const SIDE_LABELS_AUDIO = ['>', '>', '>', '>', '>', '>', '>', 'Stop'];
const SIDE_LABELS_RIPPLE = ['H+', 'H-', 'S+', 'S-', 'T+', 'T-', 'B+', 'B-'];
const SIDE_LABELS_MARQUEE = ['⏯', '↺', 'S+', 'S-', 'H+', 'H-', 'B+', 'B-'];
const SIDE_LABELS_LIGHTSHOW = ['Cyc', 'Aud', 'H+', 'H-', 'S+', 'S-', 'B+', 'B-'];

export const LaunchpadGrid = forwardRef<LaunchpadGridHandle, LaunchpadGridProps>(
  ({ model, engineMode, onPadPointer, onTopButtonClick, onSideButtonClick }, ref) => {
    const profile = LAUNCHPAD_PROFILES[model];
    const padRefs = useRef<Array<HTMLButtonElement | null>>(new Array(64).fill(null));
    const topRefs = useRef<Array<HTMLButtonElement | null>>(new Array(8).fill(null));
    const sideRefs = useRef<Array<HTMLButtonElement | null>>(new Array(8).fill(null));
    const pointerDownRef = useRef<boolean>(false);

    useImperativeHandle(ref, () => ({
      applyFrame(output: VisualizerRenderOutput, pressedKeys?: Set<string>) {
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const el = padRefs.current[r * 8 + c];
            if (!el) continue;
            const isPressed = pressedKeys?.has(`${r}:${c}`);
            const color = isPressed
              ? { r: 255, g: 255, b: 255 }
              : output.grid[r][c];
            const { bg, glow } = rgbToStyle(color);
            el.style.backgroundColor = bg;
            el.style.boxShadow = glow;
          }
        }

        for (let c = 0; c < 8; c++) {
          const el = topRefs.current[c];
          if (!el) continue;
          const { bg, glow } = rgbToStyle(output.topRow[c]);
          el.style.backgroundColor = bg;
          el.style.boxShadow = glow;
        }

        for (let r = 0; r < 8; r++) {
          const el = sideRefs.current[r];
          if (!el) continue;
          const { bg, glow } = rgbToStyle(output.rightCol[r]);
          el.style.backgroundColor = bg;
          el.style.boxShadow = glow;
        }
      },
    }));

    const isRoundCtrl = profile.topButtonShape === 'round';
    const isRippleActive = engineMode === 'ripple' || engineMode === 'combined';
    const isMarqueeActive = engineMode === 'marquee';
    const isLightshowActive = engineMode === 'lightshow';
    const topLabels = isLightshowActive
      ? TOP_LABELS_LIGHTSHOW
      : isMarqueeActive
      ? TOP_LABELS_MARQUEE
      : isRippleActive
      ? TOP_LABELS_RIPPLE
      : TOP_LABELS_AUDIO;
    const sideLabels = isLightshowActive
      ? SIDE_LABELS_LIGHTSHOW
      : isMarqueeActive
      ? SIDE_LABELS_MARQUEE
      : isRippleActive
      ? SIDE_LABELS_RIPPLE
      : SIDE_LABELS_AUDIO;

    return (
      <div
        className="w-full max-w-[540px] mx-auto select-none"
        onPointerUp={() => {
          pointerDownRef.current = false;
        }}
        onPointerLeave={() => {
          pointerDownRef.current = false;
        }}
      >
        <div
          className="relative rounded-2xl bg-[#141821] border border-white/12 p-4 sm:p-5 shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
          aria-label={`${profile.name} interactive hardware grid`}
        >
          {/* Top Function Row */}
          <div className="grid grid-cols-9 gap-2 sm:gap-2.5 mb-2.5 sm:mb-3 items-center">
            {Array.from({ length: 8 }).map((_, col) => (
              <button
                key={`top-${col}`}
                type="button"
                ref={(el) => {
                  topRefs.current[col] = el;
                }}
                onClick={() => onTopButtonClick?.(col)}
                className={`aspect-square flex items-center justify-center border border-white/10 cursor-pointer transition-transform duration-75 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  isRoundCtrl ? 'rounded-full scale-[0.82]' : 'rounded-[5px]'
                }`}
                style={{
                  backgroundColor: 'rgb(22, 26, 34)',
                  boxShadow:
                    'inset 0 1px 0 rgba(255,255,255,0.06), inset 0 -2px 4px rgba(0,0,0,0.45)',
                }}
                title={
                  isLightshowActive
                    ? `Animation: ${topLabels[col]}`
                    : isMarqueeActive
                    ? `Jump to ${Math.round((col / 7) * 100)}%`
                    : isRippleActive
                    ? `Pattern: ${topLabels[col]}`
                    : `Top Button ${col + 1}`
                }
              >
                <span className="text-[9px] font-mono text-white/60 pointer-events-none select-none">
                  {topLabels[col]}
                </span>
              </button>
            ))}

            <div className="aspect-square flex items-center justify-center">
              <BrandLogo className="w-full h-full rounded-[5px] border-white/10" />
            </div>
          </div>

          {/* Main 8x8 Pad Matrix + Right Scene Column */}
          <div className="grid grid-cols-9 gap-2 sm:gap-2.5">
            {Array.from({ length: 8 }).map((_, row) => (
              <React.Fragment key={`row-${row}`}>
                {Array.from({ length: 8 }).map((__, col) => (
                  <button
                    key={`pad-${row}-${col}`}
                    type="button"
                    ref={(el) => {
                      padRefs.current[row * 8 + col] = el;
                    }}
                    onPointerDown={() => {
                      pointerDownRef.current = true;
                      onPadPointer?.(row, col, true);
                    }}
                    onPointerEnter={() => {
                      if (pointerDownRef.current) {
                        onPadPointer?.(row, col, true);
                      }
                    }}
                    onPointerUp={() => onPadPointer?.(row, col, false)}
                    onPointerLeave={() => onPadPointer?.(row, col, false)}
                    className="aspect-square rounded-[6px] border border-white/10 cursor-pointer transition-transform duration-75 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    style={{
                      backgroundColor: 'rgb(22, 26, 34)',
                      boxShadow:
                        'inset 0 1px 0 rgba(255,255,255,0.06), inset 0 -2px 4px rgba(0,0,0,0.45)',
                    }}
                    aria-label={`Pad row ${8 - row} column ${col + 1}`}
                  />
                ))}

                <button
                  key={`side-${row}`}
                  type="button"
                  ref={(el) => {
                    sideRefs.current[row] = el;
                  }}
                  onClick={() => onSideButtonClick?.(row)}
                  className={`aspect-square flex items-center justify-center border border-white/10 cursor-pointer transition-transform duration-75 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    isRoundCtrl ? 'rounded-full scale-[0.82]' : 'rounded-[5px]'
                  }`}
                  style={{
                    backgroundColor: 'rgb(22, 26, 34)',
                    boxShadow:
                      'inset 0 1px 0 rgba(255,255,255,0.06), inset 0 -2px 4px rgba(0,0,0,0.45)',
                  }}
                  title={
                    isLightshowActive
                      ? `Lightshow: ${['Toggle Auto-Cycle', 'Toggle Audio Sync', 'Hue +', 'Hue -', 'Speed +', 'Speed -', 'Brightness +', 'Brightness -'][row]}`
                      : isMarqueeActive
                      ? `Marquee: ${['Play / Pause', 'Restart', 'Speed +', 'Speed -', 'Hue +', 'Hue -', 'Brightness +', 'Brightness -'][row]}`
                      : isRippleActive
                      ? `Adjust ${sideLabels[row]}`
                      : `Scene ${row + 1}`
                  }
                >
                  <span className="text-[9px] font-mono text-white/55 pointer-events-none select-none">
                    {sideLabels[row]}
                  </span>
                </button>
              </React.Fragment>
            ))}
          </div>

          <div className="mt-3.5 pt-2.5 border-t border-white/6 flex items-center justify-between text-[11px] text-slate-400 font-mono">
            <span>{profile.name}</span>
            <span>{profile.supportsRgb ? 'RGB 24-bit' : 'RG 2-bit Matrix'}</span>
          </div>
        </div>
      </div>
    );
  }
);

LaunchpadGrid.displayName = 'LaunchpadGrid';
