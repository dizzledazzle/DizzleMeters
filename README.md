# DizzleMeters — Browser Audio & Launchpad Visualizer

![DizzleMeters logo](public/assets/aistudio/markup_291925_06e8d497.jpg)

Real-time browser tab and audio metering on a Novation Launchpad, powered by Web Audio and Web MIDI.

Capture the audio from a browser tab (or a microphone, an audio file, or the built-in pad synth), analyse it into 8 logarithmic frequency bands, and stream the result to the Launchpad's 8×8 LED grid at 60 FPS — while an on-screen replica of the grid mirrors exactly what the hardware is showing. On top of the metering there are interactive ripple effects, a scrolling LED marquee, ambient lightshow animations, and a DAW note relay so the pads can play an external instrument at the same time.

## Studio engines

- **Audio Meter** — live metering of the captured audio in five visualizer modes (below).
- **Ripple FX** — pad-triggered LED patterns: Ripple, Cross, Fireworks, Wave, Spiral, Pulse, Rain and Checker, driven by pad hits, velocity and polyphonic aftertouch, with an optional built-in pad synth.
- **Audio + Ripple** — metering and ripple effects combined.
- **LED Marquee** — scrolling bitmap text across the grid, with direction (left, right, bounce, static), colour modes (solid, rainbow, gradient, audio-reactive), background glow and smooth scrolling.
- **Lightshow** — ambient animations (Plasma, Matrix, Fire, Aurora, Breathe, Sweep, Stars, Snake) with spectrum, tint or audio-reactive colour, auto-cycling, and a standby mode that plays when the meter has no audio input.

## Meter modes

- **Spectrum** — 8-band logarithmic frequency columns from sub-bass to air.
- **Peaks** — frequency columns with floating high-contrast peak-hold caps.
- **Butterfly** — centre-outward mirror wings across the grid.
- **VU Meter** — classic vertical RMS and peak level meter with clip zone.
- **Pulse** — bass-transient radial shockwaves layered with high-end shimmer.

Five colour palettes: Classic VU, Novation RGB, Thermal, Classic RG and Monochrome Ice. Meter settings cover gain, smoothing, noise floor, peak decay, brightness, dim idle pads and horizontal mirroring.

## Features

- Audio sources: browser tab capture, microphone / line input (selectable device), local audio file playback with transport, and a built-in pad synth. Tab capture discards the video stream and analyses only the audio.
- On-screen 8×8 Launchpad grid with top-row and right-column buttons, plus spectrum and oscilloscope strips.
- Launchpad profiles for Mini MK3, X, MK2 and S / Classic, with model detection from the MIDI port name. RGB models are driven in Programmer Mode over SysEx; MK2 uses its SysEx RGB lighting; the S/Classic is quantised to its 2-bit red/green LEDs. Frames are diffed so only changed LEDs are sent, batched to keep Windows MIDI drivers happy.
- Hardware controls: top-row buttons switch ripple patterns, the right column tunes hue, speed, trail and brightness live.
- DAW Note Relay: pad presses are forwarded as notes to a chosen MIDI output and channel, with Programmer, Drum Rack, Chromatic, C Minor and custom 64-pad note maps.
- MIDI monitor view logging incoming and outgoing messages.
- Settings, DAW map and your own presets are saved in the browser's local storage.
- In-app guide covering tab capture, ripple controls and hardware setup.

## Connecting a Launchpad

Web MIDI needs a browser that supports it (Chrome, Edge or Opera), and SysEx permission is needed for Programmer Mode and RGB lighting on the MK3/X and MK2. The on-screen grid works without hardware.

1. Plug the Launchpad in via USB and open the app in its own browser tab (Web MIDI is blocked inside embedded preview frames).
2. Open **MIDI & Protocol** and click **Enable Web MIDI**, granting SysEx when asked.
3. Pick the Launchpad output — on Windows, MK3/X models expose a second port (e.g. "MIDIOUT2 (LPMiniMK3 MIDI)"), which is the Programmer/LED port.
4. For the DAW relay, enable a virtual MIDI port (IAC Driver on macOS, loopMIDI on Windows), select it as the relay output, and map it in your DAW.

## Capturing tab audio

Click **Capture Tab Audio**, choose the tab playing music or video, and make sure **Also share tab audio** is enabled before confirming. Microphone and file sources are in the same source picker.

## Running it locally

Requires Node.js and npm.

```bash
npm install
npm run dev
```

The dev server runs on port 3000. Other scripts:

```bash
npm run build    # production build into dist/
npm run preview  # preview the production build
npm run lint     # TypeScript check (tsc --noEmit)
```

No API key is needed to run the visualizer. The `.env.example` file and the Gemini capability in `metadata.json` are leftovers from the AI Studio template the project started from; nothing in `src/` calls the Gemini API. The `@google/genai`, `express` and `dotenv` dependencies are likewise unused template leftovers.

## Tech stack

- React 19 and TypeScript
- Vite 8 with the React and Tailwind CSS 4 plugins
- Web Audio API for capture and analysis (2048-point FFT analyser), Web MIDI API with SysEx for Launchpad lighting and input
- lucide-react for icons

## Project structure

```text
index.html               Page shell, metadata and fonts
public/assets/           Logo image
src/
  main.tsx               Entry point
  App.tsx                Main layout, 60 FPS render/MIDI loop, settings and presets
  index.css              Theme and slider styling
  types/
    tabmeter.ts          Shared types (models, engines, settings, presets)
  audio/
    audioEngine.ts       Tab/mic/file capture and frequency analysis
    padSynth.ts          Built-in pad synth
  midi/
    launchpadMidi.ts     Launchpad profiles, Programmer Mode, SysEx frame sending
    noteMapper.ts        DAW relay note-map presets
  visualizers/
    modes.ts             Meter modes and colour palettes
    rippleEngine.ts      Ripple FX patterns
    marqueeEngine.ts     Scrolling LED text
    lightshowEngine.ts   Ambient lightshow effects
  components/
    LaunchpadGrid.tsx    On-screen 8×8 grid
    ControlRack.tsx      Engine and meter controls
    RippleSection.tsx    Ripple FX controls
    MarqueeSection.tsx   Marquee controls
    LightshowSection.tsx Lightshow controls
    MidiMonitorView.tsx  MIDI devices, protocol and message log
    SpectrumStrip.tsx    Spectrum display
    OscilloscopeStrip.tsx Waveform display
    GuideView.tsx        In-app guide
    BrandLogo.tsx        Logo
```

## Licence

No licence file is included in this repository yet.
