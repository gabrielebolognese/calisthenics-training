# iPhone checklist

Manual tests to run on the phone (brief §15). The app lives at
**https://gabrielebolognese.github.io/calisthenics-training/**. For the cloud backup items, do the Supabase setup in DEPLOY.md first. Note the result next to each line. Anything that fails goes back to me with what you saw.

The wake lock needs iOS 18.4 or later when launched from the home screen.

## Install

- [ ] Open the URL in Safari → Share → **Add to Home Screen**. The icon shows green rings on black, named "Train".
- [ ] Launch it from the home screen: no Safari bars, black status bar, content clear of the notch and the home indicator.
- [ ] Onboarding shows your week 0 numbers. Tap Start: Today shows "Block 1 · Week 1 · Day 1: Push A" with exact numbers.

## Screen stays on

- [ ] Tap START, put the phone down, don't touch it for 3 minutes: the screen stays on. The player says "Screen on" at the top right.
- [ ] Switch to another app and back during a rest: still "Screen on" a moment later.
- [ ] Low Power Mode on, then START: if the lock is refused, the player says "Screen may lock" with the Auto-Lock hint. Write down what happened.

## Timers

- [ ] Lock the phone mid-rest, unlock after 30 s: the rest shows the right remaining time (30 s less, not paused).
- [ ] Lock the phone during a rest and leave it locked past the end of the rest: after unlocking, the app has moved on to "Get in position" for the next set, with a fresh 5 s countdown.
- [ ] Holds start on their own after the 5 s countdown, beep at the end, and rest starts by itself.

## Resume

- [ ] Mid-session, swipe the app away (kill it). Reopen: "Resume session" appears. Tap CONTINUE: same step, right time, sound back on.

## Sound with music

Start music in Spotify or Apple Music, then START a session.

- [ ] Beeps play over the music, and the music keeps playing.
- [ ] Voice cues ("Set 2 of 4…", "Rest 90 seconds") play, and the music keeps playing (ducked briefly is fine, stopping is not).
- [ ] Settings (gear, top right) → Mixing with music → try "Duck briefly" and "Mix". Which one works better? Does the ring/silent switch mute the beeps?
- [ ] Note in DECISIONS.md A01: which mode, and whether music ever stopped.

## Offline

- [ ] Airplane mode on, close the app fully, reopen from the home screen: Today loads, a session runs, it saves.

## Backup file

- [ ] Settings → Export backup file: the share sheet opens. Save to Files → iCloud Drive: the file is in Files › iCloud Drive.
- [ ] Settings → Reset all data (three taps): onboarding appears.
- [ ] On the first screen, Import a backup file instead → choose the file: Logs → Sessions shows your sessions again and Today is back at the right day.

## Cloud backup

- [ ] Settings → Cloud backup → paste the token → Save token: a green dot, "Up to date", with today's time.
- [ ] Finish a session, then open Settings: the last backup time is the moment you finished.
- [ ] Airplane mode on, then Settings → Back up now: "Waiting for a connection". Airplane mode off: within a minute it turns green by itself, without a banner or a tap.
- [ ] Restore from backup lists your backups, newest first, with the session counts.

## Reinstall: the data comes back

- [ ] Settings → Back up now: green.
- [ ] Delete the app icon (hold it → Remove App → Delete). This wipes the app's data on the phone.
- [ ] Safari → the app's address → Share → Add to Home Screen, then open it.
- [ ] The first screen shows "Restore from cloud backup". Paste the token → Find my backup: it shows your latest backup with its time and session count.
- [ ] Tap Restore: Today is at the right day, the streak is back, and Logs → Sessions and Statistics show everything.
- [ ] Settings → Cloud backup shows "Up to date" with the token already filled in.

Optional safety check: after a reinstall, paste the token and tap Find my backup, then ignore the backup and tap Start. Today says "Cloud backup paused", because this phone has fewer sessions than the cloud. Settings → Cloud backup → Restore brings everything back. Nothing in the cloud was replaced.

## Skip a session, and a second session the same day (Q16–Q17)

- [ ] Today → "Skip this session" (under START) → "I trained it without the app": the next session is up at once, the skipped day shows a check in the week strip, and the streak doesn't drop.
- [ ] "Undo" under the button brings the day back. Skip again with "Skip it, I didn't train": the day shows as skipped, and Logs has no session for it.
- [ ] Finish a session: "Done for today" shows the next one. "Do the next session now" opens it with START; finish it and Today moves on again.

## Pause, back one exercise, start over (R01–R03)

- [ ] During a rest, tap ❚❚ (top right): the clock stops. Wait a minute, tap RESUME: the rest goes on from the same time.
- [ ] Pause again, close the app from the app switcher, reopen it: it opens on the Paused screen with the same time left.
- [ ] Log a set or two, then ⋯ → "Back to <previous exercise>" → tap again: that exercise starts from set 1. Finish it: in Logs the session shows its sets once, not twice.
- [ ] ⋯ → "Start the session over" → tap again: back to the warm-up. Then "Finish early and save" right away: Logs still has the sets you had logged.

## Hand training rounds and the second balance day (H01–H08)

- [ ] Today shows a "Hand training" card under the day's session, every day, with 5 boxes: 3 "goal", 2 "extra".
- [ ] Tap the first box: knuckle set (enter the reps, SAVE), a timed rest, finger set (enter the reps, SAVE). The summary says "Round 1 of 3 done" and when the next round is due.
- [ ] Back on Today the first box is ticked with the time; the second shows a clock. Tap it: a warning about the 2 h gap. Tap again: the round starts anyway.
- [ ] The day's session is still there to do, and the week strip and the PC week show Day 7 as Push balance.

## Taekwondo tab (T01–T07)

- [ ] Two big tabs at the top: Calisthenics and Taekwondo. Calisthenics looks and works as before.
- [ ] Taekwondo → Today: Month 1 · Week 1 · Day 1, Power A, START, the GTG boxes and the month 1 target.
- [ ] START: warm-up, then rep sets with DONE, rests timed; ⋯ has Pause, "Finish this exercise (stop rule)", Back and Start over.
- [ ] On a ball exercise: after the last set the app asks the ball height and how many of 10 touched it.
- [ ] Tap the first GTG box: the set runs in the player; the box is ticked with the time.
- [ ] Close and reopen the app: it opens on the tab you used last.

## Planche and balance with rest days (K01–K03)

- [ ] The week strip reads Planche, Rest, Balance, Rest, Planche, Rest, Balance; done abs or strength days keep their old names.
- [ ] On a rest day Today says "Rest day"; "Train today instead" (tap twice) brings up the next push session at once.

## Updates

- [ ] After I push a change: open the app, wait a few seconds, close and reopen it. The new version loads. It never reloads in the middle of a session.
