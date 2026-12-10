---
description: Bring in last night's Garmin data, and lighten today's workout if recovery is poor
---

Run HudFit's morning sync. Follow `CLAUDE.md` throughout.

**Keep it fast.** Don't count meals, update the bio or answer the inbox.

## 1. Get the latest

```
git fetch origin main && git checkout main && git pull --ff-only origin main
```

If `main` can't be checked out, work from `origin/main` on the branch you have. Then run:

```
node .hudfit/garmin.mjs
```

It saves Garmin's data and prints a report:

| In the report | What it is |
|---|---|
| `garmin` | Whether Garmin worked. If not, `problem` says why. |
| `hasLastNight` | Whether last night's sleep is in yet |
| `recovery` | HudFit's estimate: `good`, `fair` or `low`, with reasons. `null` means there isn't enough to judge. |
| `todayNumbers`, `averages` | This morning's numbers, and what's normal for this user |
| `newCheckins` | What the user wrote about how they feel. Only today's matter here: the full sync handles the rest. |

- **If Garmin didn't work,** carry on with whatever the report has, and tell the user the `problem`. Never ask for the key in chat. They can enter their numbers in the app instead.
- **If `hasLastNight` is false,** tell the user to open Garmin Connect so their watch syncs, then send `/morning` again. Skip to step 4, and don't leave a note.

## 2. Adjust today's workout, if needed

Look at today's sessions in `plans/workout-plan.json`. Skip this step if there isn't one, it's already done (a log in `logs/workouts/` has its ID), or it already has `adjusted`.

Take what the user wrote into account. Feeling ill or having new pain counts as `low`, whatever the numbers say.

| Recovery | Lift | Run |
|---|---|---|
| `good` or `null` | Leave it alone | Leave it alone |
| `fair` | Leave it alone, unless it's very hard. Then take 1 set off the big lifts. | Make a hard run easy |
| `low` | Cut the sets by about a third, and cap `targetRpe` at 7 | 20 to 30 minutes easy, or rest |

- **Never make a workout harder** because recovery is good.
- Change only today's session. Keep the weights, and keep the plan's `createdAt`. The phone works out weights from it.
- Keep at least one working set of every lift.
- Set the session's `adjusted` to one plain sentence for the user, with the reason: "Fewer sets today, because you slept 5 hours and your HRV is low."

One bad night isn't an emergency. If they're ill, suggest rest.

## 3. Leave a note

Add one coach note at `coach/notes/YYYY-MM/<new id>.json`, with `kind: "morning"` and today as `showUntil`.

One or two sentences: what stands out compared with their own normal, and what to do about it today. The app already shows the numbers, so don't list them. Don't diagnose, and don't worry the user about small changes.

## 4. Save

1. In `sync-state.json`, set `runs.morning` to `{ "lastRunAt": "<now, with UTC offset>", "ok": true }`. If Garmin didn't work, use `"ok": false` with a `message`. Keep everything else.
2. Run `node .hudfit/validate.mjs` and fix any errors.
3. Commit and push to `main`, as described in `CLAUDE.md`.
4. Reply in a few lines: how they slept, their recovery, any change to today's workout and why, and whether the push to `main` worked.
