import React from 'react';
import { Pause, Play, Volume2, VolumeX, Wand2 } from 'lucide-react';
import {
  DawRelaySettings,
  NoteMapPresetId,
  RipplePatternId,
  RippleSettings,
} from '../types/tabmeter';
import { RIPPLE_PATTERNS } from '../visualizers/rippleEngine';

interface RippleSectionProps {
  rippleSettings: RippleSettings;
  onChangeRipple: (patch: Partial<RippleSettings>) => void;
  onDemoBurst: () => void;
  autoPlay: boolean;
  onToggleAutoPlay: () => void;
  dawRelay: DawRelaySettings;
  onChangeDawPreset: (preset: Exclude<NoteMapPresetId, 'custom'>) => void;
  onOpenNoteMapper: () => void;
}

export const RippleSection: React.FC<RippleSectionProps> = ({
  rippleSettings,
  onChangeRipple,
  onDemoBurst,
  autoPlay,
  onToggleAutoPlay,
  dawRelay,
  onChangeDawPreset,
  onOpenNoteMapper,
}) => {
  const activePattern = RIPPLE_PATTERNS.find((p) => p.id === rippleSettings.pattern);

  return (
    <>
      {/* Ripple Patterns */}
      <section className="p-5">
        <div className="flex items-center justify-between gap-4 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Ripple FX Pattern</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Click, drag pads, or press hardware keys (Top Row 1–8 switches patterns)
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleAutoPlay}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                autoPlay
                  ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-300'
                  : 'bg-[#181D29] hover:bg-[#22293A] text-slate-300 border-white/10'
              }`}
            >
              {autoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {autoPlay ? 'Stop Demo' : 'Auto Demo'}
            </button>
            <button
              type="button"
              onClick={onDemoBurst}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[#181D29] hover:bg-[#22293A] text-slate-200 border border-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Wand2 className="w-3.5 h-3.5 text-cyan-400" />
              Burst
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 p-1 bg-[#0E1117] rounded-lg border border-white/8">
          {RIPPLE_PATTERNS.map((pat) => {
            const active = rippleSettings.pattern === pat.id;
            return (
              <button
                key={pat.id}
                type="button"
                onClick={() => onChangeRipple({ pattern: pat.id as RipplePatternId })}
                className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#1D2433] text-cyan-300 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {pat.name}
              </button>
            );
          })}
        </div>

        <p className="mt-2.5 text-xs text-slate-400">{activePattern?.description}</p>
      </section>

      {/* Ripple Physics, Hue & Aftertouch */}
      <section className="p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-100">
            Ripple Physics & Aftertouch
          </h2>
          <button
            type="button"
            onClick={() => onChangeRipple({ padSynthEnabled: !rippleSettings.padSynthEnabled })}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              rippleSettings.padSynthEnabled
                ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'
                : 'bg-[#181D29] border-white/10 text-slate-400 hover:text-slate-200'
            }`}
          >
            {rippleSettings.padSynthEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            Pad Synth {rippleSettings.padSynthEnabled ? 'On' : 'Off'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="ripple-hue" className="text-slate-300">
                Base Hue
              </label>
              <span className="font-mono text-slate-400">
                {Math.round(rippleSettings.hue)}°
              </span>
            </div>
            <input
              id="ripple-hue"
              type="range"
              min={0}
              max={360}
              step={2}
              value={rippleSettings.hue}
              onChange={(e) => onChangeRipple({ hue: parseFloat(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="ripple-speed" className="text-slate-300">
                Wave Speed
              </label>
              <span className="font-mono text-slate-400">{rippleSettings.speed.toFixed(2)}x</span>
            </div>
            <input
              id="ripple-speed"
              type="range"
              min={0.3}
              max={2.5}
              step={0.05}
              value={rippleSettings.speed}
              onChange={(e) => onChangeRipple({ speed: parseFloat(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="ripple-trail" className="text-slate-300">
                Trail Length
              </label>
              <span className="font-mono text-slate-400">{rippleSettings.trail.toFixed(2)}s</span>
            </div>
            <input
              id="ripple-trail"
              type="range"
              min={0.2}
              max={2.5}
              step={0.05}
              value={rippleSettings.trail}
              onChange={(e) => onChangeRipple({ trail: parseFloat(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="ripple-bright" className="text-slate-300">
                FX Brightness
              </label>
              <span className="font-mono text-slate-400">
                {Math.round(rippleSettings.brightness * 100)}%
              </span>
            </div>
            <input
              id="ripple-bright"
              type="range"
              min={0.2}
              max={1.0}
              step={0.05}
              value={rippleSettings.brightness}
              onChange={(e) => onChangeRipple({ brightness: parseFloat(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="ripple-at" className="text-slate-300">
                Aftertouch Response
              </label>
              <span className="font-mono text-slate-400">
                {Math.round(rippleSettings.aftertouchSensitivity * 100)}%
              </span>
            </div>
            <input
              id="ripple-at"
              type="range"
              min={0}
              max={2.0}
              step={0.1}
              value={rippleSettings.aftertouchSensitivity}
              onChange={(e) =>
                onChangeRipple({ aftertouchSensitivity: parseFloat(e.target.value) })
              }
              className="studio-slider w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="ripple-vel" className="text-slate-300">
                Click Hit Velocity
              </label>
              <span className="font-mono text-slate-400">{rippleSettings.virtualVelocity}</span>
            </div>
            <input
              id="ripple-vel"
              type="range"
              min={30}
              max={127}
              step={1}
              value={rippleSettings.virtualVelocity}
              onChange={(e) =>
                onChangeRipple({ virtualVelocity: parseInt(e.target.value, 10) })
              }
              className="studio-slider w-full"
            />
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-white/6 flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={rippleSettings.autoHueCycle}
              onChange={(e) => onChangeRipple({ autoHueCycle: e.target.checked })}
              className="accent-cyan-400 rounded"
            />
            Auto-Cycle Hue Per Pad
          </label>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Pad Map:</span>
            <select
              value={dawRelay.preset}
              onChange={(e) => {
                const val = e.target.value as NoteMapPresetId;
                if (val !== 'custom') onChangeDawPreset(val);
              }}
              className="bg-[#0E1117] border border-white/10 rounded-md px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
              aria-label="Pad note mapping preset"
            >
              <option value="c_minor">C Minor Scale</option>
              <option value="drum_rack">Drum Rack (36–99)</option>
              <option value="chromatic">Chromatic</option>
              <option value="programmer">Programmer (11–88)</option>
              <option value="custom">Custom Map</option>
            </select>
            <button
              type="button"
              onClick={onOpenNoteMapper}
              className="text-cyan-400 hover:text-cyan-300 font-medium whitespace-nowrap"
            >
              Edit Map
            </button>
          </div>
        </div>
      </section>
    </>
  );
};
