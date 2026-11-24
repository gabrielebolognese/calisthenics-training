// PLAN_SPEC §11. GTG: optional, HSPU only, Day 3 only, never in deload or test weeks, no alarms [P09].
export const GTG_DAYS = [3];
export const GTG_ROWS = 5;
export const GTG_FRACTION = 0.4;
/** "Run it in 4-week blocks, then decide whether to keep it" [D54]. */
export const GTG_BLOCK_WEEKS = 4;

export const gtgReps = (max: number) => Math.max(1, Math.round(GTG_FRACTION * max));
