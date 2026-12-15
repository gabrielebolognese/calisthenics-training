# Taekwondo (the Taekwondo tab)

The 6-month taekwondo plan and its daily GTG sets, merged on 2026-12-16 from the separate Taekwondo Timer app into this one (`DECISIONS.md` T01–T07). It runs on the calisthenics app's player, engine and screens: the same timer, rep entry, logging, pause, skip, redo, back one exercise, streak, statistics and backups. Only the plan is different.

The old app (github.com/gabrielebolognese/taekwondo-timer, gabrielebolognese.github.io/taekwondo-timer/) is left as it was: its repository and site are untouched. The Taekwondo tab started fresh at month 1, week 1, day 1, with no history brought over.

## Where things are

| What | Where |
|---|---|
| The plan, as written (source of truth) | `taekwondo/training-plan.md`, `taekwondo/gtg-plan.md` (moved from the old app's root) |
| The original PDFs | `taekwondo/*.pdf` (git-ignored, like the calisthenics PDF) |
| The plan as data | `src/tkd/plan.json`, made by `npm run tkd:parse` from the two markdown files (`scripts/tkd-parse-plan.ts`, moved from `scripts/parse-plan.ts`) |
| Plan types and helpers | `src/tkd/types.ts`, `src/tkd/plan.ts` (moved from `src/types.ts` and `src/lib/plan.ts`) |
| Plan day → this app's session and steps | `src/tkd/steps.ts` (moved from `src/lib/steps.ts`, rewritten for the shared player) |
| Movements and totals | `src/tkd/movements.ts`, `src/tkd/volume.ts` (moved from `src/lib/`; totals now count logged sets) |
| Engine: which day is today, ball heights, tests, GTG | `src/tkd/engine.ts` |
| Data | `src/tkd/db.ts`: its own IndexedDB database `taekwondo`, next to the calisthenics one |
| Screens | `src/tkd/ui/` (Today, Statistics, Logs, Settings, the summary) |
| Tests | `src/tkd/__tests__/tkd.test.ts` |

After editing either markdown file, run `npm run tkd:parse` and commit `src/tkd/plan.json`. The parser stops with an error on any row it doesn't understand.

## How the plan runs

- **Days:** month 1–6 × week 1–4 × day 1–7 (Power A, Flexibility + kicks, Tricking form + target, Power B, Flexibility + kicks, Max tricking + test, GTG + 10 min slow kicks). A day waits until it's done or skipped; after a session the next one is up tomorrow, or now with "Do the next session now". Week 4 of every month is the deload (half the sets, already in the plan data).
- **Exercises:** rep sets ("per side", "per kick, per side", "per direction, per leg"), timed holds (left, a 10 s switch, right), PNF rounds (the phases run back to back), the hip block and supersets (items alternate set by set), moving-ball rounds (yes/no, the kicks in a shuffled order), EMOMs (the minute's kick on screen), the 10 minute Sunday block, and the Saturday tests (max jump and highest kick in cm, 540 and 720 landed of 10).
- **Rest:** from the plan: jumps and strength 2 min, tricks 90 s, flexibility 30 s; between two exercises the longer of their two rests.
- **Numbers:** each month's prescription as written; moving to the next month is the progression.
- **Ball height (automatic):** after each ball exercise the app asks the height used and how many of 10 touched the ball. 8 or more raises it 5 cm next time, under 5 lowers it 5 cm. Each ball exercise keeps its own height.
- **Stop rule:** menu ⋯ → "Finish this exercise (stop rule)" ends an exercise for the day.
- **GTG:** the day's 8 slots from the plan as boxes (time and set letter, Mon and Thu without set D, 4 in a deload week). Tap the next one to run that set; 6 is the goal. The plan's hour between sets, and the hour after the main session, are shown; starting sooner needs a second tap.
- **Statistics:** time, sessions, reps, holds; kicks, jumps and 360/540/720 by movement across names; test results; ball heights. **Logs:** every session and GTG set with its sets, editable. The month's target with its goals is on Today, with ticks you set.

Sound, voice, the screen lock, the layout and backups are shared with the Calisthenics tab (Calisthenics → Settings). One backup (file or cloud) holds both.
