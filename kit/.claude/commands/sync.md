---
description: Read what's new from the phone, count meals, update the bio, plan the week, and reply
---

Run a HudFit sync. Follow `CLAUDE.md` throughout.

This version handles **personal updates, meals, nutrition targets, workouts, weekly workout plans, Garmin data, goals and inbox messages**. Calendar schedules come in a later version, so don't write those files yet.

## 1. Get the latest

```
git fetch origin main && git checkout main && git pull --ff-only origin main
```

If `main` can't be checked out, work from `origin/main` on the branch you have.

## 2. Find what's new

Read `sync-state.json`. An entry is new if its ID isn't in the matching `handledLogs` list (a missing list means none have been handled):

| Folder | List |
|---|---|
| `logs/updates/` | `handledLogs.updates` |
| `logs/workouts/` | `handledLogs.workouts` |
| `logs/weighins/` | `handledLogs.weighins` |
| `logs/meals/` | `handledLogs.meals` |
| `logs/favorites/` | `handledLogs.favorites` |
| `logs/inbox/` | `handledLogs.inbox` |
| `logs/checkins/` | `handledLogs.checkins` |

Ignore entries that a later entry deletes or replaces, but still mark both as handled.

Run `node .hudfit/training.mjs` and keep its report for steps 4 to 7. Run it again if you change `libraries/exercises.json`.

Run `node .hudfit/nutrition.mjs --full` too, for step 5. It reads the meals and weigh-ins for you, so don't open those logs.

Run `node .hudfit/garmin.mjs`. It gets the last 4 weeks of Garmin data, and lists new check-ins as `newCheckins`. Use its report in steps 4 to 7. If `garmin.ok` is false, mention the `problem` in your report and carry on without it.

Then read `goals.json`, `profile/about-me.md`, `profile/facts.json`, `profile/questions.json`, `libraries/exercises.json`, `coach/goal-progress.json` and `coach/inbox-status.json`.

## 3. Update the bio (if there are new updates)

If a check-in mentions something lasting, such as an injury or a new schedule, treat it as an update too.

Do this first, because everything else depends on it. Work through the updates from oldest to newest, by `loggedAt`. **When two conflict, the newer one wins.**

1. **`profile/facts.json`:** record the structured facts, and set `updatedAt`. Keep facts the updates don't contradict. Leave out anything unknown rather than guessing. Include medication names and doses exactly as given.
2. **`profile/about-me.md`:** rewrite the bio in plain, friendly English, addressed to the user as "you". Start with `# About me`, then use these `##` headings, skipping any you know nothing about: **Snapshot, Goals in context, Weekly rhythm, Nutrition, Health & medications, Training background, Recovery & lifestyle, What Claude is watching**. Use short paragraphs and simple bullet lists only (no tables, links or images). Keep it to about a page. Use only what the user has told you.
3. **`profile/questions.json`:**
   - An update with a `questionId` answers that question, so mark it `answered`.
   - Ask about gaps that would change your advice, such as allergies, injuries, or when the user can train. Have **no more than 3 open questions**, most useful first. Don't repeat one that was already answered or dropped.

## 4. Review workouts (if there are new ones)

1. **Match the exercises.** For each exercise not yet in `libraries/exercises.json`, matching by `id`, `name` or `aliases`, add it. This teaches the app the user's own names, and which muscles each exercise works. The report's `exercisesNotInLibrary` lists what's missing.
   - If the log has an `exerciseId`, use it as the `id` exactly, because the app already uses it.
   - If the user typed their own name for an exercise that's already in the library, add their wording to its `aliases` instead of making a duplicate. Don't give two exercises the same alias.
   - If you can't tell what it is ("the hip machine by the window"), ask through `profile/questions.json`, and leave it out for now.
2. **Read every note.** The report's `notes` has the last 14 days. Pain comes first: follow the pain rule in `CLAUDE.md`, and add lasting problems to `profile/facts.json`.
3. **`coach/training-status.json`:** start from the report's `suggestedStatus`. Choose a different one only if something the numbers can't see, such as an illness, explains them better. Set `updatedAt`, `deloadSuggested` (from the report), and a `reason`: one plain sentence, addressed to the user, with a real number in it. Leave out `muscleVolume`. The app works out cardio status by itself.
4. Mention one specific thing from the workouts in your coach note, such as a `personalRecord`.

`logs/` is never edited, even to fix a typo.

## 5. Nutrition

### Count meals
Follow steps 2 and 3 of `.claude/commands/sync-food.md`: count `mealsToCount`, and update the library. If there were any, run the report again.

### Set the daily targets (`plans/nutrition-targets.json`)

| Situation | Do this |
|---|---|
| No targets yet | Set them from `suggestedTargets` |
| The phase changed, or body stats did | Set them again from `suggestedTargets` |
| It's been 2 weeks or more since the last change, `weight.perWeekLb` isn't null, and the trend doesn't suit the phase | Adjust calories by 100 to 200 a day, using carbs first. Cutting should lose 0.5 to 1% a week, maintaining should stay within about 0.25%, and bulking should gain about 0.25 to 0.5%. |
| `weight.warning` is present | Raise calories now |
| None of these | Leave them alone. They need time to work. |

- **Keep protein the same every day, with more carbs on training days.** `suggestedTargets` already does this. Round to the nearest 5 g.
- If `suggestedTargets` has `missing`, ask for it through `profile/questions.json`, and leave the targets null. Don't guess body stats.
- Lower protein, or choose different targets, when the bio calls for it. With kidney disease, diabetes, pregnancy, a history of disordered eating, or a medication that affects food, don't set a deficit or a high protein target. Say why, and suggest their doctor or a dietitian.
- **`whyThisFits`:** one or two plain sentences with a real number. Say it's a starting point if it came from a formula. Set `updatedAt`.
- If few days are fully logged (`average.fullyLoggedDays`), don't judge their eating by it. Encourage logging instead.

### Meal ideas (`plans/meal-ideas.json`)
Write 3 to 5 ideas that fill what the user usually misses in `average`, such as protein. Include one or two for **eating out** if they do that (`eatingOut: true`, with what to order). Give each rough `macros`. Follow `diet` in `profile/facts.json`: never anything excluded, allergic or disliked. These are suggestions, so don't write a full meal plan or a shopping list. Leave `date` out, and replace the ideas only if they're a week old or no longer fit.

## 6. Goals (if there are any, or the phase isn't set)

Update `coach/goal-progress.json`:

- One entry per **active** goal. Judge progress from workout logs, what the user has told you, meals, the weight trend, and Garmin's sleep, runs and VO2 max. Without enough to go on, such as fewer than 3 workouts with that lift, use `"trend": "unknown"` and a short, useful summary, such as what you'll track. Never invent progress.
- **`suggestedPhase`:** include it only if `phase` is null or clearly works against the top goals. Explain why in a sentence, following `.hudfit/science.md`. Otherwise remove it.

## 7. Plan the workouts

The plan is `plans/workout-plan.json`. It covers **today and the next 6 days**.

### Decide what to change

| Situation | Do this |
|---|---|
| No plan, or it ends today or tomorrow | Write a new one |
| New goals, phase, injury, schedule or equipment, or the user asked for a change | Rewrite the days it affects |
| A missed workout | Fit it into the days left, or drop it. Don't cram two into one day. |
| New pain | Change the exercises it affects |
| None of these | Leave the plan alone. The phone adjusts the weights by itself. |

A plan that keeps changing is hard to follow, so keep what still works. Keep today's session, unless today's workout is already logged.

### Fit it to the user

Use `profile/facts.json`, the bio and the goals, in priority order.

- **Days:** only in their workout windows, and within `daysPerWeek`. Never on their rest days or busy times.
- **Length:** within `sessionMinutes`. Allow about 3 minutes per set, plus warm-up.
- **Exercises:** only with their equipment. Prefer what they like and already log, and avoid what they dislike. Keep the main lifts the same for 4 to 6 weeks so progress can be seen.
- **Injuries and pain:** choose exercises that avoid them. Never plan through pain.
- **Sets:** follow `.hudfit/science.md`. Compare with the report's `hardSetsPerMuscle`, and raise a muscle by no more than about 2 to 4 sets a week. Start beginners, and anyone coming back from 2 weeks off, at the low end.
- **Runs:** include them if the user runs or has an endurance goal. Give simple instructions ("30 min easy"), keep about 80% easy, and keep hard runs away from heavy leg days. Go by the Garmin report's `cardio.activities`, which lists the runs they've really done. Raise weekly minutes by no more than about 10 to 20%, and less if `cardio.status` is `ramping`.
- **Travel:** only if the user mentioned it. Set `travel: true`, and plan light runs, bodyweight work or rest.

If you don't know their days, equipment or experience, plan 3 short full-body workouts, say so in `whyThisFits`, and ask.

### Write it

- **`createdAt`:** the time now, **every time you change the plan**. The phone adjusts weights using workouts logged after this time, so before saving, update the weights in every remaining session from the report.
- **`startDate`, `endDate`:** today, and 6 days from today.
- **`whyThisFits`:** one or two sentences on why this plan suits this user.
- **`sessions`:** one for each lift and run. Give each `id` its date, such as `push-2030-01-16`. Include `minutes`.
- **Each exercise:**
  - `exerciseId` and `name` from `libraries/exercises.json`. Add new ones there first, with their muscles. Make the `id` the name in lowercase with hyphens.
  - `sets`: every set, with `weightLb` and `reps` from the report's `next`. Use `null` weight if they've never done it, so they choose. Use 0 for bodyweight. Mark warm-ups.
  - `targetRpe`: usually 7 to 8 for big lifts, and 8 to 9 for small ones.
  - `progression`: normally `double-progression`, with a rep range, and `incrementLb` of 5 for upper body or 10 for lower body. Use smaller jumps for light exercises, and 0 for bodyweight. Use `hold` when pain or a layoff means they shouldn't add weight.
  - `substitutes`: one or two that work the same muscles with different equipment.
  - `note`: only if it helps.

### Lighter weeks (deloads)

If the report's `deload.suggested` is true, make the new plan a lighter week, unless its signs have an obvious cause, such as being ill. One sign is enough if Garmin agrees: compare `averages.last7Days` with `threeWeeksBefore` for a clear drop in sleep or HRV, or a rise in resting heart rate. Don't plan two in a row.

- Set `deload: true`, and **start each lift's `id` with `deload-`**, such as `deload-push-2030-01-16`. This keeps the light weights from becoming the new normal.
- Cut the sets by about half and the weight by about 10%, with a `targetRpe` of 5 to 6 and the `hold` rule.
- Explain why in `whyThisFits`. The user can say no.

## 8. Reply to the inbox

For each new message:

- **Question:** answer it directly in a few sentences.
- **Idea, bug or lifestyle change:** acknowledge it and briefly suggest solutions. Don't promise that anything will be built.

Then:

1. **`coach/inbox-status.json`:** add an item with the `inboxId`, `status`, `reply` and `updatedAt`. Use `done` if a question is fully answered, otherwise `summarized`. Keep all existing items.
2. **`coach/backlog.md`:** for anything not `done`, add a line with the date, ID, summary and status. Keep it readable.

If a message is really about the user's life ("I hurt my shoulder"), treat it as a personal update in step 3 too.

## 9. Leave a note

If anything was new, add **one** coach note at `coach/notes/YYYY-MM/<new id>.json` with `kind: "coach"`. Say in a sentence or two what you did. Set `showUntil` to 2 days from today. If nothing was new, don't add one.

## 10. Record the sync

In `sync-state.json`, set `runs.sync` to `{ "lastRunAt": "<now, with UTC offset>", "ok": true }`. Add every new ID to its `handledLogs` list. Keep everything else. Then run `node .hudfit/nutrition.mjs --handled`, which adds the meal, favorite and weigh-in IDs for you, and `node .hudfit/garmin.mjs --handled` for the check-ins.

## 11. Check, save and report

1. Run `node .hudfit/validate.mjs` and fix any errors.
2. Commit and push to `main`, as described in `CLAUDE.md`.
3. Reply with a short report: what changed in the bio, what you noticed in the workouts, meals and recovery, any new targets and why, the plan for the week if it changed, any questions you have, your inbox replies, and whether the push to `main` worked.
