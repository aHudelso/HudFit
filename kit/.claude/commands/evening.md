---
description: Bring in the day's Garmin numbers (runs by itself every evening)
---

Run HudFit's evening update. Follow `CLAUDE.md` throughout.

**The user isn't there.** This runs by itself, so don't ask questions or wait for an answer. Keep it short. Don't count meals, change plans or answer the inbox.

## 1. Get the numbers

```
git fetch origin main && git checkout main && git pull --ff-only origin main
```

If `main` can't be checked out, work from `origin/main` on the branch you have. Then run `node .hudfit/garmin.mjs`. It saves Garmin's data and prints a report. If `garmin.ok` is false, skip to step 3.

## 2. Leave a note

Add one coach note at `coach/notes/YYYY-MM/<new id>.json`, with `kind: "evening"` and the report's `today` as `showUntil`.

One or two sentences about the day, using `todayNumbers` and `averages`, such as a stressful day, a good walk or a run. If today's stress was high, recovery was poor or sleep has been short this week, suggest an earlier night. The app already shows the numbers, so don't list them. Be encouraging, and never scold.

## 3. Save

1. In `sync-state.json`, set `runs.evening` to `{ "lastRunAt": "<now, with UTC offset>", "ok": true }`. If Garmin didn't work, use `"ok": false` and copy the report's `problem` into `message`. Keep everything else.
2. Run `node .hudfit/validate.mjs` and fix any errors.
3. Commit and push to `main`, as described in `CLAUDE.md`.
4. Reply in one or two lines, including whether the push to `main` worked.
