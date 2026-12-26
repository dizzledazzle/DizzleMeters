export interface RGBColor {
  r: number; // 0-255
  g: number; // 0-255
  b: number; // 0-255
}

// 8x8 matrix: row 0 is top, row 7 is bottom; col 0 is left, col 7 is right
export type GridMatrix = RGBColor[][];

export type LaunchpadModelId = 'mini_mk3' | 'x' | 'mk2' | 's';

export interface LaunchpadProfile {
  id: LaunchpadModelId;
  name: string;
  shortName: string;
  generation: string;
  supportsRgb: boolean;
  topButtonShape: 'square' | 'round';
  sideButtonShape: 'square' | 'round';
  padShape: 'square';
  sysexDeviceId: number;
  notes: string;
}

export type StudioEngineMode = 'audio' | 'ripple' | 'combined' | 'marquee' | 'lightshow';

export type LightshowEffectId =
  | 'plasma'
  | 'matrix'
  | 'fire'
  | 'aurora'
  | 'breathe'
  | 'sweep'
  | 'stars'
  | 'snake';

export type LightshowColorMode = 'spectrum' | 'tint' | 'audio';

export interface LightshowSettings {
  effect: LightshowEffectId;
  colorMode: LightshowColorMode;
  hue: number; // 0..360
  speed: number; // 0.3..2.5
  brightness: number; // 0.2..1.0
  autoCycle: boolean; // Rotate effects automatically
  cycleSeconds: number; // 5..30
  standbyEnabled: boolean; // Play animation when Audio Meter has no audio input
}

export type MarqueeDirection = 'left' | 'right' | 'bounce' | 'static';

export type MarqueeColorMode = 'solid' | 'rainbow' | 'gradient' | 'audio_reactive';

export interface MarqueeSettings {
  text: string;
  speed: number; // columns per second (2..20)
  direction: MarqueeDirection;
  colorMode: MarqueeColorMode;
  textHue: number; // 0..360
  secondaryHue: number; // 0..360 (used for gradient mode)
  bgEnabled: boolean;
  bgHue: number; // 0..360
  bgOpacity: number; // 0.05..0.5
  brightness: number; // 0.2..1.0
  paused: boolean;
  gapCols: number; // 1..10 blank columns between loops
  smoothScroll: boolean;
  audioBackdrop: boolean;
}

export type VisualizerModeId = 'spectrum' | 'peaks' | 'butterfly' | 'vu' | 'pulse';

export type RipplePatternId =
  | 'ripple'
  | 'cross'
  | 'fireworks'
  | 'wave'
  | 'spiral'
  | 'pulse'
  | 'rain'
  | 'checker';

export type ColorPaletteId = 'classic_vu' | 'novation_rgb' | 'thermal' | 'launchpad_rg' | 'ice';

export type AudioSourceType = 'none' | 'tab' | 'mic' | 'file' | 'synth';

export interface AudioInputDevice {
  deviceId: string;
  label: string;
}

export interface AudioAnalysisFrame {
  bands: number[]; // 8 normalized bands [0..1]
  peaks: number[]; // 8 normalized peak holds [0..1]
  rms: number; // [0..1]
  peakLevel: number; // [0..1]
  bassEnergy: number; // [0..1]
  midEnergy: number; // [0..1]
  highEnergy: number; // [0..1]
  transient: number; // [0..1] beat/onset spike
  spectrumBins: Uint8Array;
  waveformSamples: Uint8Array;
  sampleRate: number;
  isClipping: boolean;
}

export interface VisualizerSettings {
  mode: VisualizerModeId;
  palette: ColorPaletteId;
  gain: number; // 0.3 to 3.5
  smoothing: number; // 0.0 to 0.92
  noiseFloor: number; // 0.0 to 0.35
  peakDecay: number; // 0.005 to 0.05
  brightness: number; // 0.15 to 1.0
  dimIdlePads: boolean;
  mirrorHorizontal: boolean;
}

export interface RippleSettings {
  pattern: RipplePatternId;
  hue: number; // 0..360
  autoHueCycle: boolean;
  speed: number; // 0.3..2.5
  trail: number; // 0.2..2.5 (seconds / decay)
  brightness: number; // 0.2..1.0
  aftertouchSensitivity: number; // 0..2.0
  virtualVelocity: number; // 30..127
  padSynthEnabled: boolean;
}

export type NoteMapPresetId = 'programmer' | 'drum_rack' | 'chromatic' | 'c_minor' | 'custom';

export interface DawRelaySettings {
  enabled: boolean;
  outputId: string;
  channel: number; // 1..16
  preset: NoteMapPresetId;
  noteMap: number[]; // length 64, indexed by row * 8 + col (row 0 = top, row 7 = bottom)
}

export interface VisualizerRenderOutput {
  grid: GridMatrix; // 8x8
  topRow: RGBColor[]; // 8 top control buttons
  rightCol: RGBColor[]; // 8 right scene buttons
}

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
  state: string;
}

export interface MidiLogEntry {
  id: number;
  timestamp: number;
  direction: 'out' | 'in';
  summary: string;
  bytes: string;
}

export interface TabmeterPreset {
  id: string;
  name: string;
  model: LaunchpadModelId;
  engineMode?: StudioEngineMode;
  settings: VisualizerSettings;
  rippleSettings?: RippleSettings;
  marqueeSettings?: MarqueeSettings;
  lightshowSettings?: LightshowSettings;
  createdAt: number;
}

export type WorkspaceTab = 'studio' | 'midi' | 'guide';
