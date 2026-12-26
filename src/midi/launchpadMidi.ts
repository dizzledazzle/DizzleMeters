import {
  DawRelaySettings,
  LaunchpadModelId,
  LaunchpadProfile,
  MidiDeviceInfo,
  MidiLogEntry,
  RGBColor,
  VisualizerRenderOutput,
} from '../types/tabmeter';

export const LAUNCHPAD_PROFILES: Record<LaunchpadModelId, LaunchpadProfile> = {
  mini_mk3: {
    id: 'mini_mk3',
    name: 'Launchpad Mini MK3',
    shortName: 'Mini MK3',
    generation: 'MK3 Series',
    supportsRgb: true,
    topButtonShape: 'square',
    sideButtonShape: 'square',
    padShape: 'square',
    sysexDeviceId: 0x0d,
    notes: 'Uses Programmer Mode SysEx (0x0E) & RGB batch SysEx (0x03).',
  },
  x: {
    id: 'x',
    name: 'Launchpad X',
    shortName: 'LP X',
    generation: 'X / MK3 Series',
    supportsRgb: true,
    topButtonShape: 'square',
    sideButtonShape: 'square',
    padShape: 'square',
    sysexDeviceId: 0x0c,
    notes: 'Uses Programmer Mode SysEx (0x0E), RGB SysEx (0x03), & Poly Aftertouch.',
  },
  mk2: {
    id: 'mk2',
    name: 'Launchpad MK2',
    shortName: 'MK2',
    generation: 'MK2 Series',
    supportsRgb: true,
    topButtonShape: 'round',
    sideButtonShape: 'round',
    padShape: 'square',
    sysexDeviceId: 0x18,
    notes: 'Uses MK2 SysEx RGB lighting (0x0B, 0–63 color depth) & notes 11–88.',
  },
  s: {
    id: 's',
    name: 'Launchpad S / Classic',
    shortName: 'LP S',
    generation: 'Classic RG',
    supportsRgb: false,
    topButtonShape: 'round',
    sideButtonShape: 'round',
    padShape: 'square',
    sysexDeviceId: 0x00,
    notes: '2-color Red/Green LED matrix via Note On velocity bits (16·G + R + 12).',
  },
};

export function quantizeLaunchpadSRG(color: RGBColor): RGBColor {
  const redLevel = Math.min(3, Math.round((color.r / 255) * 3));
  const greenLevel = Math.min(3, Math.round((color.g / 255) * 3));
  return {
    r: redLevel * 85,
    g: greenLevel * 85,
    b: 0,
  };
}

export interface MidiPadCallbacks {
  onPadNote?: (row: number, col: number, velocity: number, pressed: boolean) => void;
  onPolyAftertouch?: (row: number, col: number, pressure: number) => void;
  onChannelAftertouch?: (pressure: number) => void;
  onTopControl?: (col: number) => void;
  onSideControl?: (row: number) => void;
}

export class LaunchpadMidiEngine {
  private midiAccess: MIDIAccess | null = null;
  private sysexGranted = false;
  private selectedOutput: MIDIOutput | null = null;
  private selectedInput: MIDIInput | null = null;
  private dawRelayOutput: MIDIOutput | null = null;

  private lastSentGrid: string[] = new Array(80).fill('');
  private forceNextFrame = false;
  private refreshTimer: number | null = null;
  private logCounter = 1;
  private onLogCallback?: (entry: MidiLogEntry) => void;
  private callbacks: MidiPadCallbacks = {};

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  }

  public isSysexGranted(): boolean {
    return this.sysexGranted;
  }

  public setLogListener(cb: (entry: MidiLogEntry) => void): void {
    this.onLogCallback = cb;
  }

  public setPadCallbacks(cbs: MidiPadCallbacks): void {
    this.callbacks = cbs;
  }

  private emitLog(direction: 'out' | 'in', summary: string, bytes: number[] | Uint8Array): void {
    if (!this.onLogCallback) return;
    const arr = Array.from(bytes).slice(0, 14);
    const hex = arr.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
    const suffix = bytes.length > 14 ? ` ... (+${bytes.length - 14}B)` : '';
    this.onLogCallback({
      id: this.logCounter++,
      timestamp: Date.now(),
      direction,
      summary,
      bytes: hex + suffix,
    });
  }

  public async connect(): Promise<{
    ok: boolean;
    sysex: boolean;
    outputs: MidiDeviceInfo[];
    error?: string;
  }> {
    if (!this.isSupported()) {
      return {
        ok: false,
        sysex: false,
        outputs: [],
        error: 'Web MIDI is not supported in this browser. Open DizzleMeters in desktop Chrome, Edge, or Opera.',
      };
    }

    try {
      this.midiAccess = await navigator.requestMIDIAccess({ sysex: true });
      this.sysexGranted = true;
    } catch (sysexErr) {
      try {
        this.midiAccess = await navigator.requestMIDIAccess({ sysex: false });
        this.sysexGranted = false;
      } catch (err) {
        const rawMsg =
          err instanceof Error
            ? err.message
            : sysexErr instanceof Error
            ? sysexErr.message
            : 'MIDI permission denied.';
        const lower = rawMsg.toLowerCase();
        const isPolicyBlock =
          (err instanceof DOMException && err.name === 'SecurityError') ||
          lower.includes('permissions policy') ||
          lower.includes('permission policy') ||
          lower.includes('disallowed');
        return {
          ok: false,
          sysex: false,
          outputs: [],
          error: isPolicyBlock
            ? 'Web MIDI is blocked inside this embedded preview frame. Open the app in its own Chrome or Edge tab to connect your Launchpad.'
            : rawMsg,
        };
      }
    }

    return {
      ok: true,
      sysex: this.sysexGranted,
      outputs: this.getOutputDevices(),
    };
  }

  public detectModelFromPortName(portName: string): LaunchpadModelId | null {
    const n = portName.toLowerCase();
    if (n.includes('mini') && n.includes('mk3')) return 'mini_mk3';
    if (n.includes('lpminimk3')) return 'mini_mk3';
    if (n.includes('lpx') || n.includes('launchpad x')) return 'x';
    if (n.includes('mk2') || n.includes('lpmk2')) return 'mk2';
    if (n.includes('launchpad s') || n.includes('launchpad mini') || n.includes('classic')) return 's';
    if (n.includes('launchpad') && !n.includes('mk3') && !n.includes(' x') && !n.includes('pro')) return 's';
    return null;
  }

  public findLaunchpadOutput(outputs: MidiDeviceInfo[]): MidiDeviceInfo | undefined {
    const matches = outputs.filter((o) => {
      const n = o.name.toLowerCase();
      return (
        n.includes('launchpad') ||
        n.includes('lpx') ||
        n.includes('lpmini') ||
        n.includes('lpmk2') ||
        n.includes('lppro')
      );
    });
    if (matches.length === 0) return undefined;

    // On Windows, Novation MK3/X/Pro expose two ports:
    //   "LPMiniMK3 MIDI" (actually DAW port) and "MIDIOUT2 (LPMiniMK3 MIDI)" (Programmer/LED port!)
    const winMidiOut2 = matches.find((o) => {
      const n = o.name.toLowerCase();
      return n.includes('midiout2') || n.includes('midiout 2') || n.includes('out 2');
    });
    if (winMidiOut2) return winMidiOut2;

    // On macOS/Linux, prefer the explicit MIDI port that is NOT the DAW/Control port
    const nonDawMidi = matches.find((o) => {
      const n = o.name.toLowerCase();
      return n.includes('midi') && !n.includes('daw');
    });
    if (nonDawMidi) return nonDawMidi;

    return matches.find((o) => !o.name.toLowerCase().includes('daw')) || matches[0];
  }

  public getOutputDevices(): MidiDeviceInfo[] {
    if (!this.midiAccess) return [];
    const list: MidiDeviceInfo[] = [];
    this.midiAccess.outputs.forEach((out) => {
      list.push({
        id: out.id,
        name: out.name || 'Unnamed MIDI Output',
        manufacturer: out.manufacturer || 'Unknown',
        state: out.state,
      });
    });
    return list;
  }

  public onDeviceStateChange(cb: (outputs: MidiDeviceInfo[]) => void): () => void {
    if (!this.midiAccess) return () => {};
    const handler = () => cb(this.getOutputDevices());
    this.midiAccess.addEventListener('statechange', handler);
    return () => this.midiAccess?.removeEventListener('statechange', handler);
  }

  public selectOutput(deviceId: string | null, model: LaunchpadModelId): void {
    if (this.refreshTimer !== null) {
      window.clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
    if (this.selectedInput) {
      this.selectedInput.onmidimessage = null;
      this.selectedInput = null;
    }
    this.lastSentGrid.fill('');
    this.forceNextFrame = true;

    if (!this.midiAccess || !deviceId) {
      this.selectedOutput = null;
      return;
    }

    const found = this.midiAccess.outputs.get(deviceId) || null;
    this.selectedOutput = found;

    if (found) {
      let matchedInput: MIDIInput | null = null;
      const outName = (found.name || '').toLowerCase();
      const isOut2 = outName.includes('midiout2') || outName.includes('out 2');

      this.midiAccess.inputs.forEach((inp) => {
        if (!inp.name || !found.name) return;
        if (inp.name === found.name) matchedInput = inp;
      });
      if (!matchedInput && isOut2) {
        this.midiAccess.inputs.forEach((inp) => {
          const inName = (inp.name || '').toLowerCase();
          if (!matchedInput && (inName.includes('midiin2') || inName.includes('in 2'))) {
            matchedInput = inp;
          }
        });
      }
      if (!matchedInput && found.name) {
        const prefix = found.name.split(' ')[0].toLowerCase();
        this.midiAccess.inputs.forEach((inp) => {
          if (!matchedInput && inp.name && prefix.length >= 3 && inp.name.toLowerCase().includes(prefix)) {
            matchedInput = inp;
          }
        });
      }
      if (matchedInput) {
        this.selectedInput = matchedInput;
        (matchedInput as MIDIInput).onmidimessage = (ev) => this.handleIncomingMidi(ev, model);
      }

      const initPort = () => {
        if (this.selectedOutput !== found) return;
        this.enterProgrammerMode(model);
        this.forceNextFrame = true;
        // Re-flush once hardware finishes switching into Programmer Mode
        this.refreshTimer = window.setTimeout(() => {
          if (this.selectedOutput === found) {
            this.lastSentGrid.fill('');
            this.forceNextFrame = true;
          }
        }, 120);
      };

      if (typeof found.open === 'function' && found.connection !== 'open') {
        found.open().then(initPort).catch(() => initPort());
      } else {
        initPort();
      }
    }
  }

  public selectDawRelayOutput(deviceId: string | null): void {
    if (!this.midiAccess || !deviceId) {
      this.dawRelayOutput = null;
      return;
    }
    this.dawRelayOutput = this.midiAccess.outputs.get(deviceId) || null;
    if (this.dawRelayOutput) {
      this.emitLog('out', `DAW Relay Armed (${this.dawRelayOutput.name})`, [0xb0, 0x7b, 0x00]);
    }
  }

  public relayPadNote(
    row: number,
    col: number,
    velocity: number,
    pressed: boolean,
    relay: DawRelaySettings
  ): void {
    if (!relay.enabled || !this.dawRelayOutput) return;
    const note = relay.noteMap[row * 8 + col] ?? 60;
    const ch = Math.max(0, Math.min(15, relay.channel - 1));
    const status = (pressed ? 0x90 : 0x80) | ch;
    const vel = pressed ? Math.max(1, Math.min(127, Math.round(velocity))) : 0;
    const msg = [status, note, vel];
    this.dawRelayOutput.send(msg);
    this.emitLog('out', `DAW Relay ${pressed ? 'On' : 'Off'} Note ${note} v${vel}`, msg);
  }

  public relayAftertouch(row: number, col: number, pressure: number, relay: DawRelaySettings): void {
    if (!relay.enabled || !this.dawRelayOutput) return;
    const note = relay.noteMap[row * 8 + col] ?? 60;
    const ch = Math.max(0, Math.min(15, relay.channel - 1));
    const msg = [0xa0 | ch, note, Math.max(0, Math.min(127, Math.round(pressure)))];
    this.dawRelayOutput.send(msg);
  }

  private decodeGridCoord(note: number, model: LaunchpadModelId): { row: number; col: number } | null {
    if (model === 's') {
      const row = Math.floor(note / 16);
      const col = note % 16;
      if (row >= 0 && row < 8 && col >= 0 && col < 8) return { row, col };
      return null;
    }
    const lpRow = Math.floor(note / 10);
    const lpCol = note % 10;
    if (lpRow >= 1 && lpRow <= 8 && lpCol >= 1 && lpCol <= 8) {
      return { row: 8 - lpRow, col: lpCol - 1 };
    }
    return null;
  }

  private handleIncomingMidi(ev: MIDIMessageEvent, model: LaunchpadModelId): void {
    if (!ev.data || ev.data.length < 2) return;
    const status = ev.data[0];
    const data1 = ev.data[1];
    const data2 = ev.data[2] ?? 0;
    const type = status & 0xf0;

    if (type === 0x90 || type === 0x80) {
      const pressed = type === 0x90 && data2 > 0;
      const coord = this.decodeGridCoord(data1, model);
      if (coord) {
        this.emitLog('in', `Pad (${coord.row + 1},${coord.col + 1}) v${data2}`, ev.data);
        this.callbacks.onPadNote?.(coord.row, coord.col, data2, pressed);
      } else if (pressed) {
        this.handleChromeButton(data1, model);
      }
    } else if (type === 0xa0) {
      const coord = this.decodeGridCoord(data1, model);
      if (coord) {
        this.callbacks.onPolyAftertouch?.(coord.row, coord.col, data2);
      }
    } else if (type === 0xd0) {
      this.callbacks.onChannelAftertouch?.(data1);
    } else if (type === 0xb0 && data2 > 0) {
      this.emitLog('in', `CC ${data1} val ${data2}`, ev.data);
      this.handleChromeButton(data1, model);
    }
  }

  private handleChromeButton(code: number, model: LaunchpadModelId): void {
    if (model === 's') {
      if (code >= 104 && code <= 111) {
        this.callbacks.onTopControl?.(code - 104);
      } else if (code % 16 === 8) {
        const row = Math.floor(code / 16);
        if (row >= 0 && row < 8) this.callbacks.onSideControl?.(row);
      }
      return;
    }

    if (code >= 91 && code <= 98) {
      this.callbacks.onTopControl?.(code - 91);
    } else if (code >= 19 && code <= 89 && code % 10 === 9) {
      const lpRow = Math.floor(code / 10);
      const uiRow = 8 - lpRow;
      if (uiRow >= 0 && uiRow < 8) this.callbacks.onSideControl?.(uiRow);
    }
  }

  private safeSend(port: MIDIOutput | null, msg: number[], label?: string): boolean {
    if (!port) return false;
    try {
      port.send(msg);
      return true;
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'MIDI send failed';
      this.emitLog('out', `${label || 'Send Error'}: ${reason}`, msg);
      return false;
    }
  }

  public enterProgrammerMode(model: LaunchpadModelId): void {
    if (!this.selectedOutput) return;
    const profile = LAUNCHPAD_PROFILES[model];

    if (model === 'mini_mk3' || model === 'x') {
      if (this.sysexGranted) {
        const msg = [0xf0, 0x00, 0x20, 0x29, 0x02, profile.sysexDeviceId, 0x0e, 0x01, 0xf7];
        if (this.safeSend(this.selectedOutput, msg, 'Programmer Mode')) {
          this.emitLog('out', `Enter Programmer Mode (${profile.shortName})`, msg);
        }
      } else {
        this.emitLog('out', 'SysEx NOT granted — cannot enter Programmer Mode', []);
      }
    } else if (model === 'mk2') {
      if (this.sysexGranted) {
        const msg = [0xf0, 0x00, 0x20, 0x29, 0x02, 0x18, 0x22, 0x00, 0xf7];
        if (this.safeSend(this.selectedOutput, msg, 'Session Layout')) {
          this.emitLog('out', 'Select Session Layout (MK2)', msg);
        }
      } else {
        this.emitLog('out', 'SysEx NOT granted — cannot select MK2 layout', []);
      }
    } else if (model === 's') {
      const reset = [0xb0, 0x00, 0x00];
      if (this.safeSend(this.selectedOutput, reset, 'Reset LP S')) {
        this.emitLog('out', 'Reset Grid (LP S)', reset);
      }
    }
    this.lastSentGrid.fill('');
    this.forceNextFrame = true;
  }

  public clearAll(model: LaunchpadModelId): void {
    this.lastSentGrid.fill('');
    this.forceNextFrame = false;
    if (!this.selectedOutput) return;
    if (model === 's') {
      const msg = [0xb0, 0x00, 0x00];
      this.safeSend(this.selectedOutput, msg, 'Clear LP S');
      this.emitLog('out', 'Clear All LEDs (LP S)', msg);
      return;
    }

    const black: RGBColor = { r: 0, g: 0, b: 0 };
    const emptyGrid = Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => black));
    const emptyRow = Array.from({ length: 8 }, () => black);
    this.sendFrame({ grid: emptyGrid, topRow: emptyRow, rightCol: emptyRow }, model, true);
  }

  public sendFrame(output: VisualizerRenderOutput, model: LaunchpadModelId, forceAll = false): number {
    if (!this.selectedOutput) return 0;
    const shouldForce = forceAll || this.forceNextFrame;
    this.forceNextFrame = false;

    if (model === 's') {
      return this.sendLaunchpadSFrame(output, shouldForce);
    }

    if (!this.sysexGranted) {
      return this.sendNoteFallbackFrame(output, shouldForce);
    }

    if (model === 'mk2') {
      return this.sendMk2SysexFrame(output, shouldForce);
    }

    return this.sendMk3SysexFrame(output, model, shouldForce);
  }

  private sendMk3SysexFrame(
    output: VisualizerRenderOutput,
    model: LaunchpadModelId,
    forceAll: boolean
  ): number {
    if (!this.selectedOutput) return 0;
    const deviceId = LAUNCHPAD_PROFILES[model].sysexDeviceId;
    const specs: number[] = [];
    let changedCount = 0;

    for (let uiRow = 0; uiRow < 8; uiRow++) {
      const lpRow = 8 - uiRow;
      for (let col = 0; col < 8; col++) {
        const c = output.grid[uiRow][col];
        const r7 = Math.min(127, Math.round((c.r / 255) * 127));
        const g7 = Math.min(127, Math.round((c.g / 255) * 127));
        const b7 = Math.min(127, Math.round((c.b / 255) * 127));
        const idx = uiRow * 8 + col;
        const sig = `${r7},${g7},${b7}`;
        if (forceAll || this.lastSentGrid[idx] !== sig) {
          this.lastSentGrid[idx] = sig;
          const note = lpRow * 10 + (col + 1);
          specs.push(0x03, note, r7, g7, b7);
          changedCount++;
        }
      }
    }

    for (let col = 0; col < 8; col++) {
      const c = output.topRow[col];
      const r7 = Math.min(127, Math.round((c.r / 255) * 127));
      const g7 = Math.min(127, Math.round((c.g / 255) * 127));
      const b7 = Math.min(127, Math.round((c.b / 255) * 127));
      const idx = 64 + col;
      const sig = `${r7},${g7},${b7}`;
      if (forceAll || this.lastSentGrid[idx] !== sig) {
        this.lastSentGrid[idx] = sig;
        specs.push(0x03, 91 + col, r7, g7, b7);
        changedCount++;
      }
    }

    for (let uiRow = 0; uiRow < 8; uiRow++) {
      const c = output.rightCol[uiRow];
      const r7 = Math.min(127, Math.round((c.r / 255) * 127));
      const g7 = Math.min(127, Math.round((c.g / 255) * 127));
      const b7 = Math.min(127, Math.round((c.b / 255) * 127));
      const idx = 72 + uiRow;
      const sig = `${r7},${g7},${b7}`;
      if (forceAll || this.lastSentGrid[idx] !== sig) {
        this.lastSentGrid[idx] = sig;
        const note = (8 - uiRow) * 10 + 9;
        specs.push(0x03, note, r7, g7, b7);
        changedCount++;
      }
    }

    // Batch in chunks of 32 LEDs (<=168 bytes) so Windows MIDI drivers never drop large SysEx frames
    const CHUNK_SPECS = 32 * 5;
    for (let i = 0; i < specs.length; i += CHUNK_SPECS) {
      const slice = specs.slice(i, i + CHUNK_SPECS);
      const msg = [0xf0, 0x00, 0x20, 0x29, 0x02, deviceId, 0x03, ...slice, 0xf7];
      this.safeSend(this.selectedOutput, msg, 'RGB SysEx');
    }
    if (changedCount > 0 && (forceAll || changedCount >= 48)) {
      const preview = [0xf0, 0x00, 0x20, 0x29, 0x02, deviceId, 0x03, ...specs.slice(0, 10), 0xf7];
      this.emitLog('out', `RGB Frame (${changedCount} pads)`, preview);
    }
    return changedCount;
  }

  private sendMk2SysexFrame(output: VisualizerRenderOutput, forceAll: boolean): number {
    if (!this.selectedOutput) return 0;
    const payload: number[] = [];
    let changedCount = 0;

    for (let uiRow = 0; uiRow < 8; uiRow++) {
      const lpRow = 8 - uiRow;
      for (let col = 0; col < 8; col++) {
        const c = output.grid[uiRow][col];
        const r6 = Math.min(63, Math.round((c.r / 255) * 63));
        const g6 = Math.min(63, Math.round((c.g / 255) * 63));
        const b6 = Math.min(63, Math.round((c.b / 255) * 63));
        const idx = uiRow * 8 + col;
        const sig = `${r6},${g6},${b6}`;
        if (forceAll || this.lastSentGrid[idx] !== sig) {
          this.lastSentGrid[idx] = sig;
          const led = lpRow * 10 + (col + 1);
          payload.push(led, r6, g6, b6);
          changedCount++;
        }
      }
    }

    for (let uiRow = 0; uiRow < 8; uiRow++) {
      const c = output.rightCol[uiRow];
      const r6 = Math.min(63, Math.round((c.r / 255) * 63));
      const g6 = Math.min(63, Math.round((c.g / 255) * 63));
      const b6 = Math.min(63, Math.round((c.b / 255) * 63));
      const idx = 72 + uiRow;
      const sig = `${r6},${g6},${b6}`;
      if (forceAll || this.lastSentGrid[idx] !== sig) {
        this.lastSentGrid[idx] = sig;
        payload.push((8 - uiRow) * 10 + 9, r6, g6, b6);
        changedCount++;
      }
    }

    const CHUNK = 32 * 4;
    for (let i = 0; i < payload.length; i += CHUNK) {
      const slice = payload.slice(i, i + CHUNK);
      const msg = [0xf0, 0x00, 0x20, 0x29, 0x02, 0x18, 0x0b, ...slice, 0xf7];
      this.safeSend(this.selectedOutput, msg, 'MK2 RGB SysEx');
    }
    if (changedCount > 0 && (forceAll || changedCount >= 48)) {
      this.emitLog('out', `MK2 Frame (${changedCount} pads)`, payload.slice(0, 12));
    }
    return changedCount;
  }

  private sendLaunchpadSFrame(output: VisualizerRenderOutput, forceAll: boolean): number {
    if (!this.selectedOutput) return 0;
    let changedCount = 0;

    for (let uiRow = 0; uiRow < 8; uiRow++) {
      for (let col = 0; col < 8; col++) {
        const c = output.grid[uiRow][col];
        const r2 = Math.min(3, Math.round((c.r / 255) * 3));
        const g2 = Math.min(3, Math.round((c.g / 255) * 3));
        const velocity = 16 * g2 + r2 + 12;
        const idx = uiRow * 8 + col;
        const sig = String(velocity);
        if (forceAll || this.lastSentGrid[idx] !== sig) {
          this.lastSentGrid[idx] = sig;
          const note = uiRow * 16 + col;
          this.safeSend(this.selectedOutput, [0x90, note, velocity]);
          changedCount++;
        }
      }
    }
    return changedCount;
  }

  private sendNoteFallbackFrame(output: VisualizerRenderOutput, forceAll: boolean): number {
    if (!this.selectedOutput) return 0;
    let changedCount = 0;
    for (let uiRow = 0; uiRow < 8; uiRow++) {
      const lpRow = 8 - uiRow;
      for (let col = 0; col < 8; col++) {
        const c = output.grid[uiRow][col];
        const lum = Math.max(c.r, c.g, c.b);
        let vel = 0;
        if (lum > 18) {
          if (c.r > c.g + 40 && c.r > c.b + 40) vel = 5;
          else if (c.r > 140 && c.g > 100 && c.b < 80) vel = 9;
          else if (c.g > c.r && c.g > c.b) vel = 21;
          else if (c.b > c.r) vel = 45;
          else vel = 3;
        }
        const idx = uiRow * 8 + col;
        const sig = String(vel);
        if (forceAll || this.lastSentGrid[idx] !== sig) {
          this.lastSentGrid[idx] = sig;
          const note = lpRow * 10 + (col + 1);
          this.safeSend(this.selectedOutput, [0x90, note, vel]);
          changedCount++;
        }
      }
    }
    return changedCount;
  }
}
