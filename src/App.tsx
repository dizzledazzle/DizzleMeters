import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FilePlaybackState, TabmeterAudioEngine } from './audio/audioEngine';
import { PadSynthEngine } from './audio/padSynth';
import { ControlRack } from './components/ControlRack';
import { BrandLogo } from './components/BrandLogo';
import { GuideView } from './components/GuideView';
import { LaunchpadGrid, LaunchpadGridHandle } from './components/LaunchpadGrid';
import { MidiMonitorView } from './components/MidiMonitorView';
import { OscilloscopeStrip, OscilloscopeStripHandle } from './components/OscilloscopeStrip';
import { SpectrumStrip, SpectrumStripHandle } from './components/SpectrumStrip';
import { LAUNCHPAD_PROFILES, LaunchpadMidiEngine } from './midi/launchpadMidi';
import { buildNoteMapPreset } from './midi/noteMapper';
import {
  AudioInputDevice,
  AudioSourceType,
  DawRelaySettings,
  LaunchpadModelId,
  LightshowSettings,
  MarqueeSettings,
  MidiDeviceInfo,
  MidiLogEntry,
  NoteMapPresetId,
  RippleSettings,
  StudioEngineMode,
  TabmeterPreset,
  VisualizerRenderOutput,
  VisualizerSettings,
  WorkspaceTab,
} from './types/tabmeter';
import {
  LaunchpadLightshowEngine,
  LIGHTSHOW_EFFECTS,
} from './visualizers/lightshowEngine';
import {
  COLOR_PALETTES,
  renderVisualizerFrame,
  samplePaletteColor,
  VISUALIZER_MODES,
} from './visualizers/modes';
import {
  compositeMarqueeOverAudio,
  LaunchpadMarqueeEngine,
} from './visualizers/marqueeEngine';
import {
  blendVisualizerOutputs,
  LaunchpadRippleEngine,
  RIPPLE_PATTERNS,
} from './visualizers/rippleEngine';

const DEFAULT_SETTINGS: VisualizerSettings = {
  mode: 'butterfly',
  palette: 'classic_vu',
  gain: 1.35,
  smoothing: 0.72,
  noiseFloor: 0.06,
  peakDecay: 0.016,
  brightness: 0.95,
  dimIdlePads: true,
  mirrorHorizontal: false,
};

const DEFAULT_RIPPLE_SETTINGS: RippleSettings = {
  pattern: 'ripple',
  hue: 192,
  autoHueCycle: true,
  speed: 1.1,
  trail: 1.15,
  brightness: 0.95,
  aftertouchSensitivity: 1.0,
  virtualVelocity: 112,
  padSynthEnabled: false,
};

const DEFAULT_MARQUEE_SETTINGS: MarqueeSettings = {
  text: 'DIZZLEMETERS',
  speed: 7.5,
  direction: 'left',
  colorMode: 'solid',
  textHue: 192,
  secondaryHue: 300,
  bgEnabled: false,
  bgHue: 220,
  bgOpacity: 0.16,
  brightness: 0.95,
  paused: false,
  gapCols: 4,
  smoothScroll: true,
  audioBackdrop: false,
};

const DEFAULT_LIGHTSHOW_SETTINGS: LightshowSettings = {
  effect: 'aurora',
  colorMode: 'spectrum',
  hue: 192,
  speed: 1.0,
  brightness: 0.9,
  autoCycle: false,
  cycleSeconds: 12,
  standbyEnabled: true,
};

const DEFAULT_DAW_RELAY: DawRelaySettings = {
  enabled: false,
  outputId: '',
  channel: 1,
  preset: 'c_minor',
  noteMap: buildNoteMapPreset('c_minor'),
};

const PRESETS_STORAGE_KEY = 'tabmeter.presets.v1';
const SETTINGS_STORAGE_KEY = 'tabmeter.settings.v2';
const DAW_STORAGE_KEY = 'tabmeter.dawRelay.v1';

function loadStoredSettings(): {
  model: LaunchpadModelId;
  engineMode: StudioEngineMode;
  settings: VisualizerSettings;
  rippleSettings: RippleSettings;
  marqueeSettings: MarqueeSettings;
  lightshowSettings: LightshowSettings;
} {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return {
        model: 'x',
        engineMode: 'combined',
        settings: DEFAULT_SETTINGS,
        rippleSettings: DEFAULT_RIPPLE_SETTINGS,
        marqueeSettings: DEFAULT_MARQUEE_SETTINGS,
        lightshowSettings: DEFAULT_LIGHTSHOW_SETTINGS,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      model:
        parsed.model && LAUNCHPAD_PROFILES[parsed.model as LaunchpadModelId]
          ? parsed.model
          : 'x',
      engineMode:
        parsed.engineMode === 'audio' ||
        parsed.engineMode === 'ripple' ||
        parsed.engineMode === 'combined' ||
        parsed.engineMode === 'marquee' ||
        parsed.engineMode === 'lightshow'
          ? parsed.engineMode
          : 'combined',
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      rippleSettings: { ...DEFAULT_RIPPLE_SETTINGS, ...(parsed.rippleSettings || {}) },
      marqueeSettings: { ...DEFAULT_MARQUEE_SETTINGS, ...(parsed.marqueeSettings || {}) },
      lightshowSettings: { ...DEFAULT_LIGHTSHOW_SETTINGS, ...(parsed.lightshowSettings || {}) },
    };
  } catch {
    return {
      model: 'x',
      engineMode: 'combined',
      settings: DEFAULT_SETTINGS,
      rippleSettings: DEFAULT_RIPPLE_SETTINGS,
      marqueeSettings: DEFAULT_MARQUEE_SETTINGS,
      lightshowSettings: DEFAULT_LIGHTSHOW_SETTINGS,
    };
  }
}

function loadStoredDawRelay(): DawRelaySettings {
  try {
    const raw = localStorage.getItem(DAW_STORAGE_KEY);
    if (!raw) return DEFAULT_DAW_RELAY;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_DAW_RELAY,
      ...parsed,
      noteMap:
        Array.isArray(parsed.noteMap) && parsed.noteMap.length === 64
          ? parsed.noteMap
          : DEFAULT_DAW_RELAY.noteMap,
    };
  } catch {
    return DEFAULT_DAW_RELAY;
  }
}

function loadStoredPresets(): TabmeterPreset[] {
  try {
    const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as TabmeterPreset[]) : [];
  } catch {
    return [];
  }
}

// Computer keyboard rows mapped to bottom 4 Launchpad rows (rows 4..7)
const KEYBOARD_PAD_MAP: Record<string, [number, number]> = {
  '1': [4, 0], '2': [4, 1], '3': [4, 2], '4': [4, 3], '5': [4, 4], '6': [4, 5], '7': [4, 6], '8': [4, 7],
  q: [5, 0], w: [5, 1], e: [5, 2], r: [5, 3], t: [5, 4], y: [5, 5], u: [5, 6], i: [5, 7],
  a: [6, 0], s: [6, 1], d: [6, 2], f: [6, 3], g: [6, 4], h: [6, 5], j: [6, 6], k: [6, 7],
  z: [7, 0], x: [7, 1], c: [7, 2], v: [7, 3], b: [7, 4], n: [7, 5], m: [7, 6], ',': [7, 7],
};

export default function App() {
  const initial = loadStoredSettings();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('studio');
  const [engineMode, setEngineMode] = useState<StudioEngineMode>(initial.engineMode);
  const [model, setModel] = useState<LaunchpadModelId>(initial.model);
  const [settings, setSettings] = useState<VisualizerSettings>(initial.settings);
  const [rippleSettings, setRippleSettings] = useState<RippleSettings>(initial.rippleSettings);
  const [marqueeSettings, setMarqueeSettings] = useState<MarqueeSettings>(initial.marqueeSettings);
  const [lightshowSettings, setLightshowSettings] = useState<LightshowSettings>(initial.lightshowSettings);
  const [dawRelay, setDawRelay] = useState<DawRelaySettings>(loadStoredDawRelay);
  const [presets, setPresets] = useState<TabmeterPreset[]>(loadStoredPresets);

  // Audio state
  const [sourceType, setSourceType] = useState<AudioSourceType>('none');
  const [sourceLabel, setSourceLabel] = useState<string>('No input connected');
  const [audioError, setAudioError] = useState<string | null>(null);
  const [micDevices, setMicDevices] = useState<AudioInputDevice[]>([]);
  const [selectedMicId, setSelectedMicId] = useState<string>('');
  const [filePlayback, setFilePlayback] = useState<FilePlaybackState | null>(null);
  const [synthMuted, setSynthMuted] = useState<boolean>(false);

  // MIDI state
  const [midiConnected, setMidiConnected] = useState<boolean>(false);
  const [midiConnecting, setMidiConnecting] = useState<boolean>(false);
  const [sysexGranted, setSysexGranted] = useState<boolean>(false);
  const [midiError, setMidiError] = useState<string | null>(null);
  const [midiOutputs, setMidiOutputs] = useState<MidiDeviceInfo[]>([]);
  const [selectedOutputId, setSelectedOutputId] = useState<string>('');
  const [midiFps, setMidiFps] = useState<number>(45);
  const [midiLogs, setMidiLogs] = useState<MidiLogEntry[]>([]);
  const [rippleAutoPlay, setRippleAutoPlay] = useState<boolean>(false);

  // Engine refs
  const audioRef = useRef<TabmeterAudioEngine | null>(null);
  const padSynthRef = useRef<PadSynthEngine | null>(null);
  const midiRef = useRef<LaunchpadMidiEngine | null>(null);
  const midiStateUnsubRef = useRef<(() => void) | null>(null);
  const rippleRef = useRef<LaunchpadRippleEngine | null>(null);
  const marqueeRef = useRef<LaunchpadMarqueeEngine | null>(null);
  const lightshowRef = useRef<LaunchpadLightshowEngine | null>(null);
  const gridRef = useRef<LaunchpadGridHandle | null>(null);
  const stripRef = useRef<SpectrumStripHandle | null>(null);
  const scopeRef = useRef<OscilloscopeStripHandle | null>(null);

  // Mutable animation loop refs
  const engineModeRef = useRef(engineMode);
  engineModeRef.current = engineMode;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const rippleSettingsRef = useRef(rippleSettings);
  rippleSettingsRef.current = rippleSettings;
  const marqueeSettingsRef = useRef(marqueeSettings);
  marqueeSettingsRef.current = marqueeSettings;
  const lightshowSettingsRef = useRef(lightshowSettings);
  lightshowSettingsRef.current = lightshowSettings;
  const dawRelayRef = useRef(dawRelay);
  dawRelayRef.current = dawRelay;
  const modelRef = useRef(model);
  modelRef.current = model;
  const midiFpsRef = useRef(midiFps);
  midiFpsRef.current = midiFps;
  const selectedOutputIdRef = useRef(selectedOutputId);
  selectedOutputIdRef.current = selectedOutputId;
  const sourceTypeRef = useRef(sourceType);
  sourceTypeRef.current = sourceType;
  const pressedPadsRef = useRef<Set<string>>(new Set());
  const sweepUntilRef = useRef<number>(0);

  if (!audioRef.current) audioRef.current = new TabmeterAudioEngine();
  if (!padSynthRef.current) padSynthRef.current = new PadSynthEngine();
  if (!midiRef.current) midiRef.current = new LaunchpadMidiEngine();
  if (!rippleRef.current) rippleRef.current = new LaunchpadRippleEngine();
  if (!marqueeRef.current) marqueeRef.current = new LaunchpadMarqueeEngine();
  if (!lightshowRef.current) lightshowRef.current = new LaunchpadLightshowEngine();

  // Persist settings, DAW map, and presets
  useEffect(() => {
    try {
      localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify({
          model,
          engineMode,
          settings,
          rippleSettings,
          marqueeSettings,
          lightshowSettings,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [model, engineMode, settings, rippleSettings, marqueeSettings, lightshowSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(DAW_STORAGE_KEY, JSON.stringify(dawRelay));
    } catch {
      // ignore
    }
  }, [dawRelay]);

  useEffect(() => {
    try {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(presets));
    } catch {
      // ignore
    }
  }, [presets]);

  useEffect(() => {
    audioRef.current?.setSmoothing(settings.smoothing);
  }, [settings.smoothing]);

  // Unified pad press/release handler (shared by virtual grid, hardware MIDI, and keyboard)
  const triggerPadInteraction = useCallback(
    (row: number, col: number, velocity: number, pressed: boolean) => {
      const key = `${row}:${col}`;
      const now = performance.now();
      const relay = dawRelayRef.current;
      const rSettings = rippleSettingsRef.current;

      if (pressed) {
        pressedPadsRef.current.add(key);
        if (engineModeRef.current === 'ripple' || engineModeRef.current === 'combined') {
          rippleRef.current?.triggerPad(row, col, velocity, rSettings, now);
        }
        if (rSettings.padSynthEnabled) {
          const note = relay.noteMap[row * 8 + col] ?? 60;
          padSynthRef.current?.noteOn(key, note, velocity);
        }
        midiRef.current?.relayPadNote(row, col, velocity, true, relay);
      } else {
        pressedPadsRef.current.delete(key);
        rippleRef.current?.releasePad(row, col, now);
        padSynthRef.current?.noteOff(key);
        midiRef.current?.relayPadNote(row, col, 0, false, relay);
      }
    },
    []
  );

  // Top-row hardware/virtual control handler
  const handleTopButtonClick = useCallback((col: number) => {
    if (engineModeRef.current === 'lightshow') {
      const ef = LIGHTSHOW_EFFECTS[col];
      if (ef) {
        lightshowRef.current?.resetCycle(ef.id);
        setLightshowSettings((prev) => ({ ...prev, effect: ef.id }));
      }
    } else if (engineModeRef.current === 'marquee') {
      marqueeRef.current?.jumpToProgress(col / 7);
    } else if (engineModeRef.current === 'ripple' || engineModeRef.current === 'combined') {
      const pat = RIPPLE_PATTERNS[col];
      if (pat) {
        setRippleSettings((prev) => ({ ...prev, pattern: pat.id }));
      }
    } else if (col < VISUALIZER_MODES.length) {
      setSettings((prev) => ({ ...prev, mode: VISUALIZER_MODES[col].id }));
    }
  }, []);

  // Right-column hardware/virtual control handler
  const handleSideButtonClick = useCallback((row: number) => {
    if (engineModeRef.current === 'audio') return;
    if (engineModeRef.current === 'lightshow') {
      setLightshowSettings((prev) => {
        switch (row) {
          case 0:
            return { ...prev, autoCycle: !prev.autoCycle };
          case 1:
            return {
              ...prev,
              colorMode: prev.colorMode === 'audio' ? 'spectrum' : 'audio',
            };
          case 2:
            return { ...prev, hue: (prev.hue + 24) % 360 };
          case 3:
            return { ...prev, hue: (prev.hue - 24 + 360) % 360 };
          case 4:
            return { ...prev, speed: Math.min(2.5, Number((prev.speed + 0.2).toFixed(2))) };
          case 5:
            return { ...prev, speed: Math.max(0.3, Number((prev.speed - 0.2).toFixed(2))) };
          case 6:
            return { ...prev, brightness: Math.min(1.0, Number((prev.brightness + 0.1).toFixed(2))) };
          case 7:
            return { ...prev, brightness: Math.max(0.2, Number((prev.brightness - 0.1).toFixed(2))) };
          default:
            return prev;
        }
      });
      return;
    }
    if (engineModeRef.current === 'marquee') {
      if (row === 1) {
        marqueeRef.current?.restart();
        return;
      }
      setMarqueeSettings((prev) => {
        switch (row) {
          case 0:
            return { ...prev, paused: !prev.paused };
          case 2:
            return { ...prev, speed: Math.min(20, Number((prev.speed + 1).toFixed(1))) };
          case 3:
            return { ...prev, speed: Math.max(2, Number((prev.speed - 1).toFixed(1))) };
          case 4:
            return { ...prev, textHue: (prev.textHue + 24) % 360 };
          case 5:
            return { ...prev, textHue: (prev.textHue - 24 + 360) % 360 };
          case 6:
            return { ...prev, brightness: Math.min(1.0, Number((prev.brightness + 0.1).toFixed(2))) };
          case 7:
            return { ...prev, brightness: Math.max(0.2, Number((prev.brightness - 0.1).toFixed(2))) };
          default:
            return prev;
        }
      });
      return;
    }
    setRippleSettings((prev) => {
      switch (row) {
        case 0:
          return { ...prev, hue: (prev.hue + 24) % 360 };
        case 1:
          return { ...prev, hue: (prev.hue - 24 + 360) % 360 };
        case 2:
          return { ...prev, speed: Math.min(2.5, Number((prev.speed + 0.2).toFixed(2))) };
        case 3:
          return { ...prev, speed: Math.max(0.3, Number((prev.speed - 0.2).toFixed(2))) };
        case 4:
          return { ...prev, trail: Math.min(2.5, Number((prev.trail + 0.2).toFixed(2))) };
        case 5:
          return { ...prev, trail: Math.max(0.2, Number((prev.trail - 0.2).toFixed(2))) };
        case 6:
          return { ...prev, brightness: Math.min(1.0, Number((prev.brightness + 0.1).toFixed(2))) };
        case 7:
          return { ...prev, brightness: Math.max(0.2, Number((prev.brightness - 0.1).toFixed(2))) };
        default:
          return prev;
      }
    });
  }, []);

  // Wire MIDI logs, pad notes, poly/channel aftertouch, and top/side hardware buttons
  useEffect(() => {
    const midi = midiRef.current!;
    midi.setLogListener((entry) => {
      setMidiLogs((prev) => [entry, ...prev].slice(0, 80));
    });
    midi.setPadCallbacks({
      onPadNote: (row, col, velocity, pressed) => {
        triggerPadInteraction(row, col, velocity || 100, pressed);
      },
      onPolyAftertouch: (row, col, pressure) => {
        rippleRef.current?.updatePolyAftertouch(row, col, pressure);
        midiRef.current?.relayAftertouch(row, col, pressure, dawRelayRef.current);
      },
      onChannelAftertouch: (pressure) => {
        rippleRef.current?.updateChannelAftertouch(pressure);
      },
      onTopControl: (col) => handleTopButtonClick(col),
      onSideControl: (row) => handleSideButtonClick(row),
    });
    return () => {
      audioRef.current?.dispose();
      padSynthRef.current?.dispose();
    };
  }, [triggerPadInteraction, handleTopButtonClick, handleSideButtonClick]);

  // Computer keyboard pad play support (1-8, q-i, a-k, z-,)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const coord = KEYBOARD_PAD_MAP[e.key.toLowerCase()];
      if (coord) {
        triggerPadInteraction(coord[0], coord[1], rippleSettingsRef.current.virtualVelocity, true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const coord = KEYBOARD_PAD_MAP[e.key.toLowerCase()];
      if (coord) {
        triggerPadInteraction(coord[0], coord[1], 0, false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [triggerPadInteraction]);

  // Poll file transport progress
  useEffect(() => {
    if (sourceType !== 'file') {
      setFilePlayback(null);
      return;
    }
    const id = window.setInterval(() => {
      const st = audioRef.current?.getFilePlaybackState() || null;
      setFilePlayback(st);
    }, 250);
    return () => window.clearInterval(id);
  }, [sourceType]);

  // Main 60 FPS Render & MIDI Stream Loop
  useEffect(() => {
    let rafId = 0;
    let lastMidiSend = 0;
    let fpsFrames = 0;
    let fpsLastTick = performance.now();
    let currentFps = 60;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);

      fpsFrames++;
      if (now - fpsLastTick >= 500) {
        currentFps = Math.round((fpsFrames * 1000) / (now - fpsLastTick));
        fpsFrames = 0;
        fpsLastTick = now;
      }

      const activeEngine = engineModeRef.current;
      const activeSettings = settingsRef.current;
      const activeRipple = rippleSettingsRef.current;
      const activeModel = modelRef.current;

      const audioFrame = audioRef.current!.readFrame(
        activeSettings.gain,
        activeSettings.noiseFloor,
        activeSettings.peakDecay
      );

      let renderOutput: VisualizerRenderOutput;
      if (now < sweepUntilRef.current) {
        const progress = 1 - (sweepUntilRef.current - now) / 1400;
        const grid = Array.from({ length: 8 }, (_, r) =>
          Array.from({ length: 8 }, (__, c) => {
            const diag = (r + c) / 14;
            const dist = Math.abs(diag - progress);
            const intensity = Math.max(0, 1 - dist * 4.5);
            const col = samplePaletteColor(activeSettings.palette, diag);
            return {
              r: Math.round(col.r * intensity * activeSettings.brightness),
              g: Math.round(col.g * intensity * activeSettings.brightness),
              b: Math.round(col.b * intensity * activeSettings.brightness),
            };
          })
        );
        const bar = Array.from({ length: 8 }, (_, i) =>
          samplePaletteColor(activeSettings.palette, (i / 7 + progress) % 1)
        );
        renderOutput = { grid, topRow: bar, rightCol: bar };
      } else if (activeEngine === 'lightshow') {
        renderOutput = lightshowRef.current!.render(
          lightshowSettingsRef.current,
          activeModel,
          now,
          sourceTypeRef.current !== 'none' ? audioFrame : undefined
        );
      } else if (activeEngine === 'marquee') {
        const activeMarquee = marqueeSettingsRef.current;
        const marqueeOut = marqueeRef.current!.render(
          activeMarquee,
          activeModel,
          now,
          sourceTypeRef.current !== 'none' ? audioFrame : undefined
        );
        if (activeMarquee.audioBackdrop && sourceTypeRef.current !== 'none') {
          const audioOut = renderVisualizerFrame(audioFrame, activeSettings, activeModel);
          renderOutput = compositeMarqueeOverAudio(audioOut, marqueeOut);
        } else {
          renderOutput = marqueeOut;
        }
      } else if (activeEngine === 'ripple') {
        renderOutput = rippleRef.current!.render(activeRipple, activeModel, now, true);
      } else if (activeEngine === 'combined') {
        const rippleOut = rippleRef.current!.render(activeRipple, activeModel, now, true);
        if (sourceTypeRef.current === 'none') {
          if (lightshowSettingsRef.current.standbyEnabled) {
            const standbyOut = lightshowRef.current!.render(
              lightshowSettingsRef.current,
              activeModel,
              now
            );
            renderOutput = blendVisualizerOutputs(standbyOut, rippleOut);
          } else {
            renderOutput = rippleOut;
          }
        } else {
          const audioOut = renderVisualizerFrame(audioFrame, activeSettings, activeModel);
          renderOutput = blendVisualizerOutputs(audioOut, rippleOut);
        }
      } else if (
        sourceTypeRef.current === 'none' &&
        lightshowSettingsRef.current.standbyEnabled
      ) {
        renderOutput = lightshowRef.current!.render(
          lightshowSettingsRef.current,
          activeModel,
          now
        );
      } else {
        renderOutput = renderVisualizerFrame(audioFrame, activeSettings, activeModel);
      }

      if (pressedPadsRef.current.size > 0 && activeEngine === 'audio') {
        pressedPadsRef.current.forEach((key) => {
          const [rStr, cStr] = key.split(':');
          const r = Number(rStr);
          const c = Number(cStr);
          if (renderOutput.grid[r]?.[c]) {
            renderOutput.grid[r][c] = { r: 255, g: 255, b: 255 };
          }
        });
      }

      gridRef.current?.applyFrame(renderOutput, activeEngine === 'audio' ? pressedPadsRef.current : undefined);
      stripRef.current?.draw(audioFrame, activeSettings.palette, currentFps);
      scopeRef.current?.draw(audioFrame, activeSettings.gain);

      const minInterval = 1000 / Math.max(15, midiFpsRef.current);
      if (now - lastMidiSend >= minInterval) {
        lastMidiSend = now;
        midiRef.current?.sendFrame(renderOutput, activeModel);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Audio Handlers
  const handleStartTabAudio = useCallback(async () => {
    setAudioError(null);
    const res = await audioRef.current!.startTabAudio(() => {
      setSourceType('none');
      setSourceLabel('No input connected');
    });
    if (res.ok) {
      setSourceType('tab');
      setSourceLabel(audioRef.current!.getSourceLabel());
      if (engineModeRef.current === 'ripple') {
        setEngineMode('combined');
      }
    } else if (res.error) {
      setAudioError(res.error);
    }
  }, []);

  const handleStartMicAudio = useCallback(async (deviceId?: string) => {
    setAudioError(null);
    const res = await audioRef.current!.startMicInput(deviceId);
    if (res.ok) {
      setSourceType('mic');
      setSourceLabel(audioRef.current!.getSourceLabel());
      const devs = await audioRef.current!.listInputDevices();
      setMicDevices(devs);
      if (!deviceId && devs.length > 0) {
        setSelectedMicId(devs[0].deviceId);
      }
    } else if (res.error) {
      setAudioError(res.error);
    }
  }, []);

  const handleStartFileAudio = useCallback(async (file: File) => {
    setAudioError(null);
    const res = await audioRef.current!.startFileAudio(file);
    if (res.ok) {
      setSourceType('file');
      setSourceLabel(audioRef.current!.getSourceLabel());
      setFilePlayback(audioRef.current!.getFilePlaybackState());
    } else if (res.error) {
      setAudioError(res.error);
    }
  }, []);

  const handleStartSynth = useCallback(() => {
    setAudioError(null);
    audioRef.current!.startTestSynth();
    setSourceType('synth');
    setSourceLabel(audioRef.current!.getSourceLabel());
  }, []);

  const handleStopAudio = useCallback(() => {
    audioRef.current!.stopActiveSource();
    setSourceType('none');
    setSourceLabel('No input connected');
    setFilePlayback(null);
  }, []);

  const handleToggleSynthMute = useCallback(() => {
    const next = !synthMuted;
    setSynthMuted(next);
    audioRef.current?.setSynthMuted(next);
  }, [synthMuted]);

  // MIDI Handlers
  const handleConnectMidi = useCallback(async () => {
    setMidiError(null);
    setMidiConnecting(true);
    try {
      const res = await midiRef.current!.connect();
      if (!res.ok) {
        setMidiError(res.error || 'Could not initialize Web MIDI.');
        return;
      }
      setMidiConnected(true);
      setSysexGranted(res.sysex);
      setMidiOutputs(res.outputs);

      const lp = midiRef.current!.findLaunchpadOutput(res.outputs);
      if (lp && !selectedOutputId) {
        const detected = midiRef.current!.detectModelFromPortName(lp.name);
        const targetModel = detected || modelRef.current;
        if (detected && detected !== modelRef.current) {
          setModel(detected);
        }
        setSelectedOutputId(lp.id);
        midiRef.current!.selectOutput(lp.id, targetModel);
      }

      if (dawRelayRef.current.outputId) {
        midiRef.current!.selectDawRelayOutput(dawRelayRef.current.outputId);
      }

      midiStateUnsubRef.current?.();
      midiStateUnsubRef.current = midiRef.current!.onDeviceStateChange((updated) => {
        setMidiOutputs(updated);
        if (!selectedOutputIdRef.current) {
          const newlyPlugged = midiRef.current!.findLaunchpadOutput(updated);
          if (newlyPlugged) {
            const detected = midiRef.current!.detectModelFromPortName(newlyPlugged.name);
            const targetModel = detected || modelRef.current;
            if (detected && detected !== modelRef.current) {
              setModel(detected);
            }
            setSelectedOutputId(newlyPlugged.id);
            midiRef.current!.selectOutput(newlyPlugged.id, targetModel);
          }
        }
      });
    } finally {
      setMidiConnecting(false);
    }
  }, [selectedOutputId]);

  const handleSelectOutput = useCallback(
    (id: string) => {
      setSelectedOutputId(id);
      const found = midiOutputs.find((o) => o.id === id);
      const detected = found ? midiRef.current?.detectModelFromPortName(found.name) : null;
      const targetModel = detected || model;
      if (detected && detected !== model) {
        setModel(detected);
      }
      midiRef.current?.selectOutput(id || null, targetModel);
    },
    [midiOutputs, model]
  );

  const handleChangeModel = useCallback(
    (nextModel: LaunchpadModelId) => {
      setModel(nextModel);
      if (selectedOutputId) {
        midiRef.current?.selectOutput(selectedOutputId, nextModel);
      }
    },
    [selectedOutputId]
  );

  const handlePadPointer = useCallback(
    (row: number, col: number, pressed: boolean) => {
      triggerPadInteraction(
        row,
        col,
        pressed ? rippleSettingsRef.current.virtualVelocity : 0,
        pressed
      );
    },
    [triggerPadInteraction]
  );

  const handleDemoBurst = useCallback(() => {
    const hits: Array<[number, number, number, number]> = [
      [Math.floor(Math.random() * 4) + 2, Math.floor(Math.random() * 4) + 2, 127, 0],
      [Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1, 108, 220],
      [Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1, 118, 460],
    ];
    hits.forEach(([r, c, vel, delayMs]) => {
      window.setTimeout(() => {
        rippleRef.current?.triggerPad(r, c, vel, rippleSettingsRef.current, performance.now());
        window.setTimeout(() => {
          rippleRef.current?.releasePad(r, c, performance.now());
        }, 260);
      }, delayMs);
    });
  }, []);

  // Continuous rhythmic Auto Demo loop when enabled
  useEffect(() => {
    if (!rippleAutoPlay) return;
    if (engineModeRef.current === 'audio') {
      setEngineMode('ripple');
    }
    const fire = () => {
      const r = Math.floor(Math.random() * 6) + 1;
      const c = Math.floor(Math.random() * 6) + 1;
      const vel = 90 + Math.floor(Math.random() * 38);
      rippleRef.current?.triggerPad(r, c, vel, rippleSettingsRef.current, performance.now());
      window.setTimeout(() => {
        rippleRef.current?.releasePad(r, c, performance.now());
      }, 280);
    };
    fire();
    const id = window.setInterval(fire, 620);
    return () => window.clearInterval(id);
  }, [rippleAutoPlay]);

  const handleRunSweepTest = useCallback(() => {
    sweepUntilRef.current = performance.now() + 1400;
  }, []);

  const handleClearHardware = useCallback(() => {
    sweepUntilRef.current = 0;
    rippleRef.current?.clear();
    midiRef.current?.clearAll(model);
  }, [model]);

  // Settings, DAW Relay, & Presets
  const handleChangeSettings = useCallback((patch: Partial<VisualizerSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleChangeRipple = useCallback((patch: Partial<RippleSettings>) => {
    setRippleSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleChangeMarquee = useCallback((patch: Partial<MarqueeSettings>) => {
    setMarqueeSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleRestartMarquee = useCallback(() => {
    marqueeRef.current?.restart();
  }, []);

  const handleChangeLightshow = useCallback((patch: Partial<LightshowSettings>) => {
    if (patch.effect) {
      lightshowRef.current?.resetCycle(patch.effect);
    }
    setLightshowSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleChangeDawRelay = useCallback((patch: Partial<DawRelaySettings>) => {
    setDawRelay((prev) => {
      const next = { ...prev, ...patch };
      if (patch.outputId !== undefined) {
        midiRef.current?.selectDawRelayOutput(patch.outputId || null);
      }
      return next;
    });
  }, []);

  const handleChangeDawPreset = useCallback((preset: Exclude<NoteMapPresetId, 'custom'>) => {
    setDawRelay((prev) => ({
      ...prev,
      preset,
      noteMap: buildNoteMapPreset(preset),
    }));
  }, []);

  const handleUpdatePadNote = useCallback((padIndex: number, note: number) => {
    setDawRelay((prev) => {
      const nextMap = [...prev.noteMap];
      nextMap[padIndex] = Math.max(0, Math.min(127, note));
      return {
        ...prev,
        preset: 'custom',
        noteMap: nextMap,
      };
    });
  }, []);

  const handleSavePreset = useCallback(
    (name: string) => {
      const next: TabmeterPreset = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name,
        model,
        engineMode,
        settings,
        rippleSettings,
        marqueeSettings,
        lightshowSettings,
        createdAt: Date.now(),
      };
      setPresets((prev) => [next, ...prev]);
    },
    [model, engineMode, settings, rippleSettings, marqueeSettings, lightshowSettings]
  );

  const handleLoadPreset = useCallback(
    (preset: TabmeterPreset) => {
      if (preset.engineMode) setEngineMode(preset.engineMode);
      setSettings(preset.settings);
      if (preset.rippleSettings) setRippleSettings(preset.rippleSettings);
      if (preset.marqueeSettings) setMarqueeSettings(preset.marqueeSettings);
      if (preset.lightshowSettings) setLightshowSettings(preset.lightshowSettings);
      handleChangeModel(preset.model);
    },
    [handleChangeModel]
  );

  const handleDeletePreset = useCallback((id: string) => {
    setPresets((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const selectedOutputName =
    midiOutputs.find((o) => o.id === selectedOutputId)?.name || 'Virtual Simulator';

  return (
    <div className="min-h-screen bg-[#0B0D12] text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-white/10 bg-[#0E1117]">
        <div className="max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Logo & Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('studio')}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group"
          >
            <BrandLogo className="w-8 h-8 rounded-lg group-hover:border-cyan-400/50 transition-colors" />
            <span className="font-display text-xl font-bold tracking-tight text-white">
              DizzleMeters
            </span>
          </button>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('studio')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'studio'
                  ? 'border-cyan-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-100'
              }`}
            >
              Visualizer Studio
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('midi')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'midi'
                  ? 'border-cyan-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-100'
              }`}
            >
              MIDI & Protocol
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'guide'
                  ? 'border-cyan-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-100'
              }`}
            >
              Setup Guide
            </button>
          </nav>

          {/* Zone 3: Single Primary Action CTA */}
          <div className="shrink-0">
            {sourceType === 'none' ? (
              <button
                type="button"
                onClick={handleStartTabAudio}
                className="px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Capture Tab Audio
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopAudio}
                className="px-4 py-2 text-xs font-semibold text-slate-100 bg-[#1B2230] hover:bg-[#242D40] border border-white/12 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Stop Audio
              </button>
            )}
          </div>
        </div>

        {/* Mobile navigation row */}
        <div className="md:hidden border-t border-white/8 px-6 py-2 flex items-center gap-6 text-xs font-medium overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('studio')}
            className={`whitespace-nowrap shrink-0 ${
              activeTab === 'studio' ? 'text-cyan-400' : 'text-slate-400'
            }`}
          >
            Visualizer Studio
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('midi')}
            className={`whitespace-nowrap shrink-0 ${
              activeTab === 'midi' ? 'text-cyan-400' : 'text-slate-400'
            }`}
          >
            MIDI & Protocol
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('guide')}
            className={`whitespace-nowrap shrink-0 ${
              activeTab === 'guide' ? 'text-cyan-400' : 'text-slate-400'
            }`}
          >
            Setup Guide
          </button>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-6 py-7">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
              {activeTab === 'studio'
                ? 'Launchpad Audio & Ripple Studio'
                : activeTab === 'midi'
                ? 'MIDI Hardware & DAW Relay'
                : 'Setup & Architecture Guide'}
            </h1>
            <p className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-2">
              <span>{LAUNCHPAD_PROFILES[model].name}</span>
              <span aria-hidden="true">·</span>
              <span>
                {engineMode === 'lightshow'
                  ? `Lightshow (${LIGHTSHOW_EFFECTS.find((e) => e.id === lightshowSettings.effect)?.name})`
                  : engineMode === 'marquee'
                  ? `Marquee (${marqueeSettings.direction})`
                  : engineMode === 'ripple'
                  ? `Ripple (${RIPPLE_PATTERNS.find((p) => p.id === rippleSettings.pattern)?.name})`
                  : engineMode === 'combined'
                  ? `${VISUALIZER_MODES.find((m) => m.id === settings.mode)?.name} + ${
                      RIPPLE_PATTERNS.find((p) => p.id === rippleSettings.pattern)?.name
                    }`
                  : sourceType === 'none' && lightshowSettings.standbyEnabled
                  ? `Standby (${LIGHTSHOW_EFFECTS.find((e) => e.id === lightshowSettings.effect)?.name})`
                  : `${VISUALIZER_MODES.find((m) => m.id === settings.mode)?.name} Mode`}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {engineMode === 'lightshow'
                  ? lightshowSettings.colorMode === 'audio'
                    ? 'Audio Sync'
                    : lightshowSettings.colorMode === 'tint'
                    ? 'Single Hue'
                    : 'Spectrum'
                  : engineMode === 'marquee'
                  ? marqueeSettings.colorMode === 'audio_reactive'
                    ? 'Audio Reactive'
                    : marqueeSettings.colorMode.charAt(0).toUpperCase() +
                      marqueeSettings.colorMode.slice(1)
                  : COLOR_PALETTES[settings.palette].name}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-300">{selectedOutputName}</span>
            </p>
          </div>

          {activeTab === 'studio' && !midiConnected && (
            <button
              type="button"
              onClick={handleConnectMidi}
              disabled={midiConnecting}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-200 bg-[#151A25] hover:bg-[#1C2332] disabled:opacity-60 border border-white/10 hover:border-cyan-400/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-wait"
            >
              {midiConnecting ? 'Connecting MIDI...' : 'Connect Launchpad MIDI'}
            </button>
          )}
          {activeTab === 'studio' && midiConnected && !selectedOutputId && (
            <button
              type="button"
              onClick={() => setActiveTab('midi')}
              className="px-3.5 py-1.5 text-xs font-medium text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {midiOutputs.length > 0 ? 'Select MIDI Output' : 'No Launchpad Detected'}
            </button>
          )}
        </div>

        {activeTab === 'studio' && midiError && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs text-amber-200 bg-amber-500/10 border border-amber-500/25 rounded-lg">
            <span>{midiError}</span>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('midi')}
                className="text-cyan-300 hover:text-cyan-200 font-medium whitespace-nowrap cursor-pointer"
              >
                Open MIDI Settings
              </button>
              <button
                type="button"
                onClick={() => setMidiError(null)}
                className="text-slate-400 hover:text-slate-200 whitespace-nowrap cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {activeTab === 'studio' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-5 lg:sticky lg:top-6">
              <LaunchpadGrid
                model={model}
                engineMode={engineMode}
                onPadPointer={handlePadPointer}
                onTopButtonClick={handleTopButtonClick}
                onSideButtonClick={handleSideButtonClick}
                ref={gridRef}
              />
              <SpectrumStrip ref={stripRef} />
              <OscilloscopeStrip ref={scopeRef} />
            </div>

            <div className="lg:col-span-6">
              <ControlRack
                engineMode={engineMode}
                onChangeEngineMode={setEngineMode}
                sourceType={sourceType}
                sourceLabel={sourceLabel}
                audioError={audioError}
                micDevices={micDevices}
                selectedMicId={selectedMicId}
                onSelectMicId={setSelectedMicId}
                onStartTabAudio={handleStartTabAudio}
                onStartMicAudio={handleStartMicAudio}
                onStartFileAudio={handleStartFileAudio}
                onStartSynth={handleStartSynth}
                onStopAudio={handleStopAudio}
                filePlayback={filePlayback}
                onToggleFilePlay={() => audioRef.current?.toggleFilePlayPause()}
                onSeekFile={(sec) => audioRef.current?.seekFile(sec)}
                synthMuted={synthMuted}
                onToggleSynthMute={handleToggleSynthMute}
                settings={settings}
                onChangeSettings={handleChangeSettings}
                rippleSettings={rippleSettings}
                onChangeRipple={handleChangeRipple}
                marqueeSettings={marqueeSettings}
                onChangeMarquee={handleChangeMarquee}
                onRestartMarquee={handleRestartMarquee}
                lightshowSettings={lightshowSettings}
                onChangeLightshow={handleChangeLightshow}
                onDemoBurst={handleDemoBurst}
                autoPlay={rippleAutoPlay}
                onToggleAutoPlay={() => setRippleAutoPlay((prev) => !prev)}
                dawRelay={dawRelay}
                onChangeDawPreset={handleChangeDawPreset}
                onOpenNoteMapper={() => setActiveTab('midi')}
                model={model}
                onChangeModel={handleChangeModel}
                presets={presets}
                onSavePreset={handleSavePreset}
                onLoadPreset={handleLoadPreset}
                onDeletePreset={handleDeletePreset}
              />
            </div>
          </div>
        )}

        {activeTab === 'midi' && (
          <MidiMonitorView
            midiSupported={midiRef.current!.isSupported()}
            midiConnected={midiConnected}
            sysexGranted={sysexGranted}
            midiError={midiError}
            outputs={midiOutputs}
            selectedOutputId={selectedOutputId}
            onConnectMidi={handleConnectMidi}
            onSelectOutput={handleSelectOutput}
            midiFps={midiFps}
            onChangeMidiFps={setMidiFps}
            model={model}
            onRunSweepTest={handleRunSweepTest}
            onClearHardware={handleClearHardware}
            logs={midiLogs}
            onClearLogs={() => setMidiLogs([])}
            dawRelay={dawRelay}
            onChangeDawRelay={handleChangeDawRelay}
            onChangeDawPreset={handleChangeDawPreset}
            onUpdatePadNote={handleUpdatePadNote}
          />
        )}

        {activeTab === 'guide' && <GuideView />}
      </main>
    </div>
  );
}
