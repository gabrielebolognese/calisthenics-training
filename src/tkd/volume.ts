// Taekwondo totals for Statistics [T07]: what every logged set added up to, by movement, so the
// same trick adds up across months and names ("540", "540 to ball", "EMOM: 540" and the 540 test
// are all 540 kicks). Moved here from the Taekwondo Timer (src/lib/volume.ts): the old app counted
// the plan's prescription for a finished day; this one counts the sets you logged, like Calisthenics.
import type { SessionLog } from '../engine/types';
import { builtFor } from './engine';
import { addVol, directionCount, kickList, reps, secs, type Vol } from './movements';

/** Reps of one line, spread over the kicks or directions it's made of. */
function repsVol(name: string, unit: string, perSide: boolean, n: number): Vol {
  const sides = perSide ? 2 : 1;
  const kicks = kickList(name);
  if (kicks.length) {
    const out: Vol = {};
    // "Per kick" counts every kick; otherwise the reps split evenly between the kicks.
    const each = /per kick/.test(unit) ? n * sides : (n * sides) / kicks.length;
    for (const k of kicks) addVol(out, reps(k, each));
    return out;
  }
  if (/per direction/.test(unit)) return reps(name, n * sides * directionCount(name));
  return reps(name, n * sides);
}

/** What one logged session (a plan day or a GTG set) added up to. */
export function sessionVolume(s: SessionLog): Vol {
  const built = builtFor(s);
  const out: Vol = {};
  if (!built) return out;
  for (const r of s.lines) {
    const step = built.steps.find((x) => x.kind !== 'rest' && x.kind !== 'warmup' && x.line === r.line);
    const p = built.prescription.lines.find((l) => l.line === r.line);
    if (!step || !p) continue;
    const name = p.name;
    switch (step.kind) {
      case 'reps':
      case 'hold':
        for (const x of r.sets) {
          if (x.seconds !== undefined) addVol(out, secs(name, x.seconds));
          else if (x.clean) addVol(out, repsVol(name, step.kind === 'reps' ? (step.unit ?? '') : '', !!p.perSide, x.reps ?? 0));
        }
        break;
      case 'emom': {
        const cues = step.cues ?? [name];
        r.sets.forEach((x, i) => addVol(out, reps(cues[i % cues.length]!, x.reps ?? 0)));
        break;
      }
      case 'attempts': {
        const tries = r.attempts ?? [];
        if (step.labels) {
          // Moving ball: every round is each kick once.
          tries.forEach((_, i) => {
            for (const k of (step.labels![i] ?? '').split(' → ')) if (k) addVol(out, reps(k, 1));
          });
        } else addVol(out, reps(name, tries.length));
        break;
      }
      case 'practice':
        for (const x of r.sets) addVol(out, secs(name, x.seconds ?? 0));
        break;
      default:
        // Max tests in cm are results, not volume.
        break;
    }
  }
  return out;
}

export interface SpinTotal {
  deg: '360' | '540' | '720';
  total: number;
  parts: { label: string; n: number }[];
}

export interface Totals {
  kicks: number;
  spins: SpinTotal[];
  jumps: number;
  /** Seconds in holds and stretches. */
  holdSec: number;
  movements: { name: string; n: number; sec: boolean }[];
}

const isKick = (m: string) => /kick/i.test(m);
const isJump = (m: string) => /jump|hop|bound|pogo|sprint/i.test(m);
const isHold = (m: string) => /split|stretch|hold|pnf|copenhagen|horse stance|pancake/i.test(m);
const SPIN_PART: [RegExp, string][] = [
  [/tuck jump$/, 'tuck jumps'],
  [/spin drill$/, 'spin drills'],
  [/kick$/, 'kicks'],
];

export function totals(sessions: SessionLog[]): Totals {
  const vol: Vol = {};
  for (const s of sessions) addVol(vol, sessionVolume(s));

  const movements = Object.entries(vol)
    .filter(([, n]) => n > 0)
    .map(([key, n]) => ({ name: key.slice(2), n: Math.round(n), sec: key.startsWith('s:') }));
  const repsOf = (test: (m: string) => boolean) => movements.filter((m) => !m.sec && test(m.name)).reduce((s, m) => s + m.n, 0);

  const spins = (['360', '540', '720'] as const).map((deg): SpinTotal => {
    const parts = new Map<string, number>();
    for (const m of movements) {
      if (m.sec || !m.name.startsWith(`${deg} `)) continue;
      const label = SPIN_PART.find(([re]) => re.test(m.name))?.[1] ?? 'other';
      parts.set(label, (parts.get(label) ?? 0) + m.n);
    }
    const list = [...parts].map(([label, n]) => ({ label, n }));
    return { deg, total: list.reduce((s, p) => s + p.n, 0), parts: list };
  });

  return {
    kicks: repsOf(isKick),
    spins,
    jumps: repsOf(isJump),
    holdSec: movements.filter((m) => m.sec && isHold(m.name)).reduce((s, m) => s + m.n, 0),
    movements: movements.sort((a, b) => Number(a.sec) - Number(b.sec) || b.n - a.n || a.name.localeCompare(b.name)),
  };
}
