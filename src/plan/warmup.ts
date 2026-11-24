// PLAN_SPEC §4. Push days: the PDF's 10 min wrist and shoulder warm-up; the split is [D09].
// Abs days: a 5 min core and hip warm-up [P08].
export interface WarmupItem {
  name: string;
  seconds: number;
}

export const WARMUP: WarmupItem[] = [
  { name: 'Wrist circles', seconds: 90 },
  { name: 'Wrist push-ups', seconds: 120 },
  { name: 'Scapular push-ups', seconds: 120 },
  { name: 'Scapular pulls', seconds: 120 },
  { name: 'Band dislocates', seconds: 90 },
  { name: 'Light planche lean', seconds: 20 },
  { name: 'Shake out', seconds: 20 },
  { name: 'Light planche lean', seconds: 20 },
];

export const ABS_WARMUP: WarmupItem[] = [
  { name: 'Cat-cow', seconds: 60 },
  { name: 'Dead bug', seconds: 60 },
  { name: 'Glute bridge', seconds: 45 },
  { name: 'Easy hollow hold', seconds: 30 },
  { name: 'Side plank, left', seconds: 30 },
  { name: 'Side plank, right', seconds: 30 },
  { name: 'Dead hang, relaxed', seconds: 45 },
];

export const warmupSeconds = (items: WarmupItem[]) => items.reduce((a, it) => a + it.seconds, 0);
