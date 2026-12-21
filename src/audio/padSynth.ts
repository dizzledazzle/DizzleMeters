import { midiNoteToFrequency } from '../midi/noteMapper';

interface ActiveVoice {
  osc: OscillatorNode;
  subOsc: OscillatorNode;
  gain: GainNode;
}

export class PadSynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeVoices = new Map<string, ActiveVoice>();

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.masterGain) {
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public noteOn(key: string, midiNote: number, velocity127: number): void {
    this.noteOff(key);
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const freq = midiNoteToFrequency(midiNote);
    const vel = Math.max(0.15, Math.min(1, velocity127 / 127));

    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800 + vel * 2600, now);
    filter.frequency.exponentialRampToValueAtTime(420 + vel * 600, now + 0.35);

    const subGain = ctx.createGain();
    subGain.gain.value = 0.25;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.45 * vel, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.18 * vel, now + 0.25);

    osc.connect(filter);
    subOsc.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);

    osc.start(now);
    subOsc.start(now);
    this.activeVoices.set(key, { osc, subOsc, gain });
  }

  public noteOff(key: string): void {
    const voice = this.activeVoices.get(key);
    if (!voice || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(Math.max(0.001, voice.gain.gain.value), now);
      voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      voice.osc.stop(now + 0.16);
      voice.subOsc.stop(now + 0.16);
    } catch {
      // ignore stopped nodes
    }
    this.activeVoices.delete(key);
  }

  public releaseAll(): void {
    Array.from(this.activeVoices.keys()).forEach((k) => this.noteOff(k));
  }

  public dispose(): void {
    this.releaseAll();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
