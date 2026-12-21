import React, { useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { Pause, Play } from 'lucide-react';
import { AudioAnalysisFrame } from '../types/tabmeter';

export interface OscilloscopeStripHandle {
  draw: (frame: AudioAnalysisFrame, gain: number) => void;
}

type TimebaseSamples = 256 | 512 | 1024;
const TIMEBASE_OPTIONS: Array<{ samples: TimebaseSamples; label: string }> = [
  { samples: 256, label: 'Tight' },
  { samples: 512, label: 'Mid' },
  { samples: 1024, label: 'Wide' },
];

export const OscilloscopeStrip = forwardRef<OscilloscopeStripHandle>((_, ref) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const windowLabelRef = useRef<HTMLSpanElement | null>(null);
  const rateLabelRef = useRef<HTMLSpanElement | null>(null);
  const ampLabelRef = useRef<HTMLSpanElement | null>(null);

  const [timebase, setTimebase] = useState<TimebaseSamples>(512);
  const [triggerLock, setTriggerLock] = useState<boolean>(true);
  const [frozen, setFrozen] = useState<boolean>(false);

  const timebaseRef = useRef<TimebaseSamples>(timebase);
  timebaseRef.current = timebase;
  const triggerRef = useRef<boolean>(triggerLock);
  triggerRef.current = triggerLock;
  const frozenRef = useRef<boolean>(frozen);
  frozenRef.current = frozen;

  useImperativeHandle(ref, () => ({
    draw(frame: AudioAnalysisFrame, gain: number) {
      if (frozenRef.current) return;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const samples = frame.waveformSamples;
      const total = samples.length;
      const viewCount = Math.min(total, timebaseRef.current);
      const w = canvas.width;
      const h = canvas.height;
      const midY = h * 0.5;

      // Update tabular metadata readouts imperatively (zero React re-renders per frame)
      if (windowLabelRef.current) {
        const ms = (viewCount / Math.max(8000, frame.sampleRate)) * 1000;
        windowLabelRef.current.textContent = `${ms.toFixed(1)} ms`;
      }
      if (rateLabelRef.current) {
        rateLabelRef.current.textContent = `${(frame.sampleRate / 1000).toFixed(1)} kHz`;
      }

      // Clear background
      ctx.clearRect(0, 0, w, h);

      // Subtle oscilloscope graticule grid
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < 4; i++) {
        const y = (h / 4) * i;
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      for (let i = 1; i < 8; i++) {
        const x = (w / 8) * i;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      ctx.stroke();

      // Stronger center zero-crossing axis line
      ctx.strokeStyle = 'rgba(255,255,255,0.11)';
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(w, midY);
      ctx.stroke();

      if (total === 0) return;

      // Find rising zero-crossing trigger point to lock periodic waveforms steadily
      let startIdx = 0;
      const maxSearch = Math.max(0, total - viewCount);
      if (triggerRef.current && maxSearch > 1) {
        for (let i = 1; i < maxSearch; i++) {
          if (samples[i - 1] < 128 && samples[i] >= 128) {
            startIdx = i;
            break;
          }
        }
      }

      // Compute peak amplitude inside displayed window
      let maxAbs = 0;
      const scaleGain = Math.max(0.5, Math.min(2.5, gain));
      for (let i = 0; i < viewCount; i++) {
        const norm = ((samples[startIdx + i] - 128) / 128) * scaleGain;
        const abs = Math.abs(norm);
        if (abs > maxAbs) maxAbs = abs;
      }

      if (ampLabelRef.current) {
        ampLabelRef.current.textContent = `±${Math.min(1, maxAbs).toFixed(2)}`;
      }

      const strokeColor = frame.isClipping
        ? 'rgba(251, 113, 133, 0.95)' // rose-400 on clip
        : maxAbs > 0.01
        ? 'rgba(34, 211, 238, 0.95)' // brand electric cyan
        : 'rgba(148, 163, 184, 0.45)'; // quiet flatline

      const fillTop = frame.isClipping
        ? 'rgba(251, 113, 133, 0.16)'
        : 'rgba(34, 211, 238, 0.14)';

      // Subtle filled waveform envelope centered on zero axis
      ctx.beginPath();
      ctx.moveTo(0, midY);
      for (let i = 0; i < viewCount; i++) {
        const x = (i / (viewCount - 1)) * w;
        const norm = Math.max(-1, Math.min(1, ((samples[startIdx + i] - 128) / 128) * scaleGain));
        const y = midY - norm * (h * 0.44);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, midY);
      ctx.closePath();
      ctx.fillStyle = fillTop;
      ctx.fill();

      // Crisp phosphor trace stroke
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < viewCount; i++) {
        const x = (i / (viewCount - 1)) * w;
        const norm = Math.max(-1, Math.min(1, ((samples[startIdx + i] - 128) / 128) * scaleGain));
        const y = midY - norm * (h * 0.44);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.75;
      ctx.lineJoin = 'round';
      ctx.shadowColor = frame.isClipping ? 'rgba(251, 113, 133, 0.65)' : 'rgba(34, 211, 238, 0.6)';
      ctx.shadowBlur = maxAbs > 0.01 ? 6 : 0;
      ctx.stroke();
      ctx.restore();
    },
  }));

  return (
    <div className="w-full max-w-[540px] mx-auto bg-[#12161F] border border-white/10 rounded-xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 mb-2.5">
        <span className="font-medium text-slate-300 whitespace-nowrap">
          Oscilloscope Waveform
        </span>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center p-0.5 bg-[#0B0E14] rounded-md border border-white/8">
            {TIMEBASE_OPTIONS.map((opt) => {
              const active = timebase === opt.samples;
              return (
                <button
                  key={opt.samples}
                  type="button"
                  onClick={() => setTimebase(opt.samples)}
                  className={`px-2 py-0.5 text-[10px] font-mono rounded transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'bg-[#1D2433] text-cyan-300' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setTriggerLock((prev) => !prev)}
            className={`px-2 py-1 text-[10px] font-mono rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              triggerLock
                ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'
                : 'bg-[#0B0E14] border-white/8 text-slate-400 hover:text-slate-200'
            }`}
            title="Lock waveform to rising zero-crossing"
          >
            Trig
          </button>

          <button
            type="button"
            onClick={() => setFrozen((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-mono rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              frozen
                ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                : 'bg-[#0B0E14] border-white/8 text-slate-400 hover:text-slate-200'
            }`}
            aria-label={frozen ? 'Resume oscilloscope' : 'Freeze oscilloscope'}
          >
            {frozen ? <Play className="w-2.5 h-2.5" /> : <Pause className="w-2.5 h-2.5" />}
            {frozen ? 'Hold' : 'Live'}
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={480}
        height={72}
        className="w-full h-[72px] block rounded-md bg-[#0B0E14] border border-white/6"
      />

      <div className="flex items-center justify-between mt-1.5 font-mono text-[10px] text-slate-500">
        <span>
          Window <span ref={windowLabelRef} className="text-slate-300">10.7 ms</span>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Amp <span ref={ampLabelRef} className="text-slate-300">±0.00</span>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Rate <span ref={rateLabelRef} className="text-slate-300">48.0 kHz</span>
        </span>
      </div>
    </div>
  );
});

OscilloscopeStrip.displayName = 'OscilloscopeStrip';
