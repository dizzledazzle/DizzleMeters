import React from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import {
  LightshowColorMode,
  LightshowEffectId,
  LightshowSettings,
} from '../types/tabmeter';
import { LIGHTSHOW_EFFECTS } from '../visualizers/lightshowEngine';

interface LightshowSectionProps {
  lightshowSettings: LightshowSettings;
  onChangeLightshow: (patch: Partial<LightshowSettings>) => void;
}

const COLOR_MODES: Array<{ id: LightshowColorMode; label: string }> = [
  { id: 'spectrum', label: 'Spectrum' },
  { id: 'tint', label: 'Single Hue' },
  { id: 'audio', label: 'Audio Sync' },
];

export const LightshowSection: React.FC<LightshowSectionProps> = ({
  lightshowSettings,
  onChangeLightshow,
}) => {
  const activeDef = LIGHTSHOW_EFFECTS.find((e) => e.id === lightshowSettings.effect);

  return (
    <>
      {/* Animation Selector */}
      <section className="p-5">
        <div className="flex items-center justify-between gap-4 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Lightshow Animations</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              8 ambient Launchpad animations (Top Row 1–8 switches live)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChangeLightshow({ autoCycle: !lightshowSettings.autoCycle })}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              lightshowSettings.autoCycle
                ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-300'
                : 'bg-[#181D29] hover:bg-[#22293A] text-slate-300 border-white/10'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${lightshowSettings.autoCycle ? 'animate-spin' : ''}`} />
            {lightshowSettings.autoCycle ? 'Cycling' : 'Auto-Cycle'}
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5 p-1 bg-[#0E1117] rounded-lg border border-white/8">
          {LIGHTSHOW_EFFECTS.map((ef) => {
            const active = lightshowSettings.effect === ef.id;
            return (
              <button
                key={ef.id}
                type="button"
                onClick={() => onChangeLightshow({ effect: ef.id as LightshowEffectId })}
                className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#1D2433] text-cyan-300 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {ef.name}
              </button>
            );
          })}
        </div>

        <p className="mt-2.5 text-xs text-slate-400">{activeDef?.description}</p>
      </section>

      {/* Color, Speed, Brightness & Standby */}
      <section className="p-5">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="text-xs font-medium text-slate-300">Color Style</div>
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#0E1117] rounded-lg border border-white/8">
            {COLOR_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeLightshow({ colorMode: m.id })}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  lightshowSettings.colorMode === m.id
                    ? 'bg-[#1D2433] text-cyan-300 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="ls-hue" className="text-slate-300">
                Base Hue
              </label>
              <span className="font-mono text-slate-400 tabular-nums">
                {Math.round(lightshowSettings.hue)}°
              </span>
            </div>
            <input
              id="ls-hue"
              type="range"
              min={0}
              max={360}
              step={2}
              value={lightshowSettings.hue}
              onChange={(e) => onChangeLightshow({ hue: parseFloat(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="ls-speed" className="text-slate-300">
                Animation Speed
              </label>
              <span className="font-mono text-slate-400 tabular-nums">
                {lightshowSettings.speed.toFixed(2)}x
              </span>
            </div>
            <input
              id="ls-speed"
              type="range"
              min={0.3}
              max={2.5}
              step={0.05}
              value={lightshowSettings.speed}
              onChange={(e) => onChangeLightshow({ speed: parseFloat(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="ls-bright" className="text-slate-300">
                LED Brightness
              </label>
              <span className="font-mono text-slate-400 tabular-nums">
                {Math.round(lightshowSettings.brightness * 100)}%
              </span>
            </div>
            <input
              id="ls-bright"
              type="range"
              min={0.2}
              max={1.0}
              step={0.05}
              value={lightshowSettings.brightness}
              onChange={(e) => onChangeLightshow({ brightness: parseFloat(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="ls-cycle" className="text-slate-300">
                Cycle Interval
              </label>
              <span className="font-mono text-slate-400 tabular-nums">
                {lightshowSettings.cycleSeconds}s
              </span>
            </div>
            <input
              id="ls-cycle"
              type="range"
              min={5}
              max={30}
              step={1}
              value={lightshowSettings.cycleSeconds}
              onChange={(e) => onChangeLightshow({ cycleSeconds: parseInt(e.target.value, 10) })}
              className="studio-slider w-full"
            />
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-white/6 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={lightshowSettings.standbyEnabled}
              onChange={(e) => onChangeLightshow({ standbyEnabled: e.target.checked })}
              className="accent-cyan-400 rounded"
            />
            Play automatically when audio is stopped
          </label>
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
            <Sparkles className="w-3 h-3 text-cyan-400" />
            Standby Mode
          </span>
        </div>
      </section>
    </>
  );
};
