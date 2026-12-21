import { NoteMapPresetId } from '../types/tabmeter';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function midiNoteToName(note: number): string {
  const clamped = Math.max(0, Math.min(127, Math.round(note)));
  const octave = Math.floor(clamped / 12) - 1;
  return `${NOTE_NAMES[clamped % 12]}${octave}`;
}

export function midiNoteToFrequency(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

// Build 64-entry array indexed by uiRow * 8 + col (uiRow 0 = top, uiRow 7 = bottom)
export function buildNoteMapPreset(preset: Exclude<NoteMapPresetId, 'custom'>): number[] {
  const map = new Array<number>(64).fill(36);

  for (let uiRow = 0; uiRow < 8; uiRow++) {
    const lpRow = 7 - uiRow; // 0 = bottom, 7 = top
    for (let col = 0; col < 8; col++) {
      const idx = uiRow * 8 + col;
      if (preset === 'programmer') {
        map[idx] = (lpRow + 1) * 10 + (col + 1);
      } else if (preset === 'drum_rack') {
        // Ableton Drum Rack 4x4 left quadrant (36..51) + right quadrant (52..67) + upper rows (68..99)
        if (col < 4 && lpRow < 4) {
          map[idx] = 36 + lpRow * 4 + col;
        } else if (col >= 4 && lpRow < 4) {
          map[idx] = 52 + lpRow * 4 + (col - 4);
        } else if (col < 4 && lpRow >= 4) {
          map[idx] = 68 + (lpRow - 4) * 4 + col;
        } else {
          map[idx] = 84 + (lpRow - 4) * 4 + (col - 4);
        }
      } else if (preset === 'chromatic') {
        map[idx] = Math.min(127, 36 + lpRow * 8 + col);
      } else if (preset === 'c_minor') {
        // C Natural Minor intervals per octave + fourths row layout
        const minorIntervals = [0, 2, 3, 5, 7, 8, 10, 12];
        const base = 36 + lpRow * 5; // fourths tuning vertically
        const note = base + minorIntervals[col];
        map[idx] = Math.min(127, note);
      }
    }
  }

  return map;
}
