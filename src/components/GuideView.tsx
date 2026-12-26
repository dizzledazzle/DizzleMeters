import React from 'react';
import { MonitorSpeaker, Usb, Sparkles, Sliders } from 'lucide-react';

export const GuideView: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-[#12161F] border border-white/10 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-100 mb-2">
          How DizzleMeters Works
        </h2>
        <p className="text-sm text-slate-400 leading-relaxed">
          This studio unifies real-time browser audio metering (DizzleMeters), interactive LED animations and DAW note relaying (Launchpad Ripple), scrolling bitmap text (LED Marquee), and ambient/standby Lightshow animations over Web Audio and USB Web MIDI.
        </p>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <MonitorSpeaker className="w-4 h-4 text-cyan-400" />
              01. Capturing Browser Tab Audio
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Click <span className="text-slate-200 font-medium">Capture Tab Audio</span> in the header. Choose the browser tab playing music or video, and make sure <span className="text-slate-200 font-medium">Also share tab audio</span> is enabled before confirming. DizzleMeters immediately discards the video stream and analyzes the audio spectrum in real time.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              02. Interactive Ripple FX & Live Controls
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Switch to <span className="text-slate-200 font-medium">Ripple FX</span> or <span className="text-slate-200 font-medium">Audio + Ripple</span> to trigger Ripple, Cross, Fireworks, Wave, Spiral, Pulse, Rain, and Checker patterns from pad hits, velocity, and polyphonic aftertouch. Use the top row (1–8) to switch patterns and the right column (H/S/T/B) to tune hue, speed, trail, and brightness live.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <Usb className="w-4 h-4 text-cyan-400" />
              03. Hardware Web MIDI & DAW Relay
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Plug in your Launchpad via USB, open <span className="text-slate-200 font-medium">MIDI & Protocol</span>, and click <span className="text-slate-200 font-medium">Enable Web MIDI</span> with SysEx granted. To play an external DAW simultaneously, enable <span className="text-slate-200 font-medium">DAW Note Relay</span>, pick your virtual MIDI port (IAC Driver or loopMIDI), and customize per-pad MIDI notes.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <Sliders className="w-4 h-4 text-cyan-400" />
              04. Calibration & Keyboard Play
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              You can click or drag across the on-screen pads, or play the bottom four pad rows from your computer keyboard (<span className="font-mono text-slate-300">1–8</span>, <span className="font-mono text-slate-300">Q–I</span>, <span className="font-mono text-slate-300">A–K</span>, <span className="font-mono text-slate-300">Z–,</span>). Toggle <span className="text-slate-200 font-medium">Pad Synth</span> to audition musical notes directly in the browser.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
