import React from 'react';
import { Pause, Play, RotateCcw, X } from 'lucide-react';
import { MarqueeColorMode, MarqueeDirection, MarqueeSettings } from '../types/tabmeter';
import { MARQUEE_PRESETS, MARQUEE_SYMBOLS } from '../visualizers/marqueeEngine';

interface MarqueeSectionProps {
  marqueeSettings: MarqueeSettings;
  onChangeMarquee: (patch: Partial<MarqueeSettings>) => void;
  onRestartMarquee: () => void;
}

const DIRECTION_OPTIONS: Array<{ id: MarqueeDirection; label: string }> = [
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
  { id: 'bounce', label: 'Bounce' },
  { id: 'static', label: 'Static' },
];

const COLOR_MODES: Array<{ id: MarqueeColorMode; label: string }> = [
  { id: 'solid', label: 'Solid' },
  { id: 'rainbow', label: 'Rainbow' },
  { id: 'gradient', label: 'Gradient' },
  { id: 'audio_reactive', label: 'Audio' },
];

export const MarqueeSection: React.FC<MarqueeSectionProps> = ({
  marqueeSettings,
  onChangeMarquee,
  onRestartMarquee,
}) => {
  const charCount = Array.from(marqueeSettings.text).length;

  const appendSymbol = (symbol: string) => {
    const next = `${marqueeSettings.text}${symbol}`.slice(0, 64);
    onChangeMarquee({ text: next });
  };

  return (
    <>
      {/* Message Text & Transport */}
      <section className="p-5">
        <div className="flex items-center justify-between gap-4 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">LED Marquee Message</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Variable-width 7-row bitmap scroller rendered across the 8×8 grid
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onChangeMarquee({ paused: !marqueeSettings.paused })}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                marqueeSettings.paused
                  ? 'bg-amber-500/15 border-amber-400/50 text-amber-300'
                  : 'bg-cyan-500/15 border-cyan-400/50 text-cyan-300'
              }`}
            >
              {marqueeSettings.paused ? (
                <Play className="w-3.5 h-3.5" />
              ) : (
                <Pause className="w-3.5 h-3.5" />
              )}
              {marqueeSettings.paused ? 'Resume' : 'Pause'}
            </button>
            <button
              type="button"
              onClick={onRestartMarquee}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[#181D29] hover:bg-[#22293A] text-slate-200 border border-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
              title="Restart scroll from beginning"
            >
              <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
              Restart
            </button>
          </div>
        </div>

        <div className="relative flex items-center">
          <input
            type="text"
            value={marqueeSettings.text}
            maxLength={64}
            onChange={(e) => onChangeMarquee({ text: e.target.value })}
            placeholder="Type message to scroll..."
            aria-label="Marquee message text"
            className="w-full bg-[#0E1117] border border-white/12 rounded-lg pl-3 pr-20 py-2 text-sm font-mono tracking-wide text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <div className="absolute right-2 flex items-center gap-1.5">
            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
              {charCount}/64
            </span>
            {marqueeSettings.text.length > 0 && (
              <button
                type="button"
                onClick={() => onChangeMarquee({ text: '' })}
                className="p-1 text-slate-500 hover:text-slate-200 transition-colors"
                aria-label="Clear message"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Quick Presets & Symbols */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {MARQUEE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  onChangeMarquee({ text: preset.text });
                  onRestartMarquee();
                }}
                className="px-2 py-1 text-[11px] font-medium text-slate-300 hover:text-cyan-300 bg-[#181D29] hover:bg-[#22293A] border border-white/8 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            {MARQUEE_SYMBOLS.map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => appendSymbol(sym)}
                className="w-6 h-6 flex items-center justify-center text-xs text-slate-300 hover:text-cyan-300 bg-[#0E1117] hover:bg-[#1D2433] border border-white/10 rounded transition-colors"
                title={`Insert ${sym}`}
              >
                {sym}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Scroll Motion & Color Style */}
      <section className="p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
          <div>
            <div className="text-xs font-medium text-slate-300 mb-1.5">Scroll Direction</div>
            <div className="grid grid-cols-4 gap-1 p-1 bg-[#0E1117] rounded-lg border border-white/8">
              {DIRECTION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeMarquee({ direction: opt.id })}
                  className={`px-1.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    marqueeSettings.direction === opt.id
                      ? 'bg-[#1D2433] text-cyan-300 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-300 mb-1.5">Color Mode</div>
            <div className="grid grid-cols-4 gap-1 p-1 bg-[#0E1117] rounded-lg border border-white/8">
              {COLOR_MODES.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeMarquee({ colorMode: opt.id })}
                  className={`px-1.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    marqueeSettings.colorMode === opt.id
                      ? 'bg-[#1D2433] text-cyan-300 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="marquee-speed" className="text-slate-300">
                Scroll Speed
              </label>
              <span className="font-mono text-slate-400 tabular-nums">
                {marqueeSettings.speed.toFixed(1)} col/s
              </span>
            </div>
            <input
              id="marquee-speed"
              type="range"
              min={2}
              max={20}
              step={0.5}
              value={marqueeSettings.speed}
              onChange={(e) => onChangeMarquee({ speed: parseFloat(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="marquee-gap" className="text-slate-300">
                Loop Gap
              </label>
              <span className="font-mono text-slate-400 tabular-nums">
                {marqueeSettings.gapCols} cols
              </span>
            </div>
            <input
              id="marquee-gap"
              type="range"
              min={1}
              max={10}
              step={1}
              value={marqueeSettings.gapCols}
              onChange={(e) => onChangeMarquee({ gapCols: parseInt(e.target.value, 10) })}
              className="studio-slider w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="marquee-hue" className="text-slate-300">
                {marqueeSettings.colorMode === 'gradient' ? 'Start Hue' : 'Text Hue'}
              </label>
              <span className="font-mono text-slate-400 tabular-nums">
                {Math.round(marqueeSettings.textHue)}°
              </span>
            </div>
            <input
              id="marquee-hue"
              type="range"
              min={0}
              max={360}
              step={2}
              value={marqueeSettings.textHue}
              onChange={(e) => onChangeMarquee({ textHue: parseFloat(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>

          {marqueeSettings.colorMode === 'gradient' ? (
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="marquee-hue2" className="text-slate-300">
                  End Hue
                </label>
                <span className="font-mono text-slate-400 tabular-nums">
                  {Math.round(marqueeSettings.secondaryHue)}°
                </span>
              </div>
              <input
                id="marquee-hue2"
                type="range"
                min={0}
                max={360}
                step={2}
                value={marqueeSettings.secondaryHue}
                onChange={(e) => onChangeMarquee({ secondaryHue: parseFloat(e.target.value) })}
                className="studio-slider w-full"
              />
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="marquee-bright" className="text-slate-300">
                  LED Brightness
                </label>
                <span className="font-mono text-slate-400 tabular-nums">
                  {Math.round(marqueeSettings.brightness * 100)}%
                </span>
              </div>
              <input
                id="marquee-bright"
                type="range"
                min={0.2}
                max={1.0}
                step={0.05}
                value={marqueeSettings.brightness}
                onChange={(e) => onChangeMarquee({ brightness: parseFloat(e.target.value) })}
                className="studio-slider w-full"
              />
            </div>
          )}

          {marqueeSettings.colorMode === 'gradient' && (
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="marquee-bright-grad" className="text-slate-300">
                  LED Brightness
                </label>
                <span className="font-mono text-slate-400 tabular-nums">
                  {Math.round(marqueeSettings.brightness * 100)}%
                </span>
              </div>
              <input
                id="marquee-bright-grad"
                type="range"
                min={0.2}
                max={1.0}
                step={0.05}
                value={marqueeSettings.brightness}
                onChange={(e) => onChangeMarquee({ brightness: parseFloat(e.target.value) })}
                className="studio-slider w-full"
              />
            </div>
          )}

          {marqueeSettings.bgEnabled && (
            <>
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="marquee-bg-hue" className="text-slate-300">
                    Backdrop Hue
                  </label>
                  <span className="font-mono text-slate-400 tabular-nums">
                    {Math.round(marqueeSettings.bgHue)}°
                  </span>
                </div>
                <input
                  id="marquee-bg-hue"
                  type="range"
                  min={0}
                  max={360}
                  step={2}
                  value={marqueeSettings.bgHue}
                  onChange={(e) => onChangeMarquee({ bgHue: parseFloat(e.target.value) })}
                  className="studio-slider w-full"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="marquee-bg-opacity" className="text-slate-300">
                    Backdrop Glow
                  </label>
                  <span className="font-mono text-slate-400 tabular-nums">
                    {Math.round(marqueeSettings.bgOpacity * 100)}%
                  </span>
                </div>
                <input
                  id="marquee-bg-opacity"
                  type="range"
                  min={0.05}
                  max={0.5}
                  step={0.02}
                  value={marqueeSettings.bgOpacity}
                  onChange={(e) => onChangeMarquee({ bgOpacity: parseFloat(e.target.value) })}
                  className="studio-slider w-full"
                />
              </div>
            </>
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-white/6 flex flex-wrap items-center gap-5">
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={marqueeSettings.smoothScroll}
              onChange={(e) => onChangeMarquee({ smoothScroll: e.target.checked })}
              className="accent-cyan-400 rounded"
            />
            Smooth Sub-Pixel Scroll
          </label>

          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={marqueeSettings.bgEnabled}
              onChange={(e) => onChangeMarquee({ bgEnabled: e.target.checked })}
              className="accent-cyan-400 rounded"
            />
            Background Fill
          </label>

          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={marqueeSettings.audioBackdrop}
              onChange={(e) => onChangeMarquee({ audioBackdrop: e.target.checked })}
              className="accent-cyan-400 rounded"
            />
            Overlay on Audio Meter
          </label>
        </div>
      </section>
    </>
  );
};
