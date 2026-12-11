---
description: Bring in today's Garmin numbers now, at any time of day
---

Run a HudFit Garmin update. Follow `CLAUDE.md` throughout.

This is the evening update, run whenever the user asks. It brings in the day so far: activities and workouts, steps, heart rate, stress and Body Battery. **Keep it short.** Don't count meals, change plans, answer the inbox or adjust today's workout. Last night's sleep and recovery belong to `/morning`, which the user runs separately.

## 1. Get the numbers

```
git fetch origin main && git checkout main && git pull --ff-only origin main
```

If `main` can't be checked out, work from `origin/main` on the branch you have. Then run `node .hudfit/garmin.mjs`. It saves Garmin's data in `external/garmin/` and prints a report.

- **If `garmin.ok` is false,** tell the user the `problem`, and skip to step 2. Never ask for the key in chat. If it says this session can't reach Garmin, the session probably isn't using the **HudFit** environment.
- **If today has few numbers,** tell the user to open Garmin Connect so their watch syncs, then send `/garmin` again.

## 2. Save

1. In `sync-state.json`, set `runs.garmin` to `{ "lastRunAt": "<now, with UTC offset>", "ok": true }`. If Garmin didn't work, use `"ok": false` and copy the report's `problem` into `message`. Keep everything else.
2. Run `node .hudfit/validate.mjs` and fix any errors.
3. Commit with a message like `garmin: 2030-01-15`, and push to `main`, as described in `CLAUDE.md`.

## 3. Reply

In two or three lines: today's activities from `todayNumbers` (type and minutes), steps and anything that stands out against `averages`, and whether the push to `main` worked. The app shows the numbers under **Today so far** on Today. Don't leave a coach note: the evening update does that at night.
