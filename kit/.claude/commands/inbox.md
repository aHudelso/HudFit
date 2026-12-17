---
description: Answer new inbox messages only, without a full sync
---

Run a HudFit inbox reply. Follow `CLAUDE.md` throughout.

**Keep it small.** The user runs this to save their Claude usage. Only answer the inbox. Don't contact Garmin, read the calendar, count meals, or run `garmin.mjs`, `training.mjs` or `schedule.mjs`. Don't change the bio, goals, plans, targets, schedule or calendar. Those wait for the next full `/sync` (see step 4).

## 1. Get the latest

```
git fetch origin main && git checkout main && git pull --ff-only origin main
```

If `main` can't be checked out, work from `origin/main` on the branch you have.

## 2. Find what's new

Read `sync-state.json`. A message in `logs/inbox/` is new if its ID isn't in `handledLogs.inbox` (a missing list means none have been handled). Ignore messages that a later entry deletes or replaces, but still mark both as handled. If one replaces or deletes a message you'd already answered, remove the old one's item from `coach/inbox-status.json` and its line from `coach/backlog.md`.

**If nothing is new,** say so in a line, and stop without committing.

A message with a **`replyTo`** continues a conversation, and `replyTo` is the ID of its first message. Read the whole thread before answering: the first message, everything else with the same `replyTo` (search `logs/inbox/` for the ID), and your replies in `coach/inbox-status.json`.

## 3. Read only what you need

Always read `profile/facts.json`, for the medications, conditions and diet that every answer must respect. Read anything else only if a message needs it:

| The message is about | Read |
|---|---|
| Goals or the phase | `goals.json`, `coach/goal-progress.json` |
| Their life, habits or background | `profile/about-me.md` |
| This week's workouts | `plans/workout-plan.json` |
| Their schedule | `plans/schedule.json` |
| Food targets or meal ideas | `plans/nutrition-targets.json`, `plans/meal-ideas.json` |
| A food's macros | `node .hudfit/nutrition.mjs --find "<food>"` |
| How training is going | `coach/training-status.json` |

## 4. Reply

For each new message, or the newest one in each thread, follow the reply rules in step 8, including which inbox it went to (`to`), of `.claude/commands/sync.md`: answer questions directly, acknowledge ideas, bugs and lifestyle changes with brief suggestions, and ask one clear question when you need a decision. Write replies as plain text, because the app doesn't show formatting in them.

**What waits for the full sync.** Here you may change only `coach/inbox-status.json`, `coach/backlog.md` and `sync-state.json`. When a message needs more, answer what you can now, say in the reply that the rest happens at their next full sync, and set that item's **`nextSync`** to a short note to yourself of what to do. For example:

- Something about their life ("I hurt my shoulder", "I start a new job Monday"): it goes into the bio at the next sync.
- A reply that settles a change you suggested, such as a change to the plan, targets or schedule.
- Anything that needs Garmin, calendar, workout or meal numbers to answer well.
- A coach message (`"to": "coach"`) asking to change the workout plan, such as moving a workout or swapping an exercise.

Calendar changes still need the user's OK in chat during a full sync.

**Safety comes first, here too.** Follow the Safety section of `CLAUDE.md` in your reply right away, without waiting for a sync. That includes pain, urgent symptoms and a crisis.

## 5. Save

1. **`coach/inbox-status.json`:** add an item for each message you answered, as described in step 8 of `.claude/commands/sync.md`, plus `nextSync` where something waits. Keep all existing items.
2. **`coach/backlog.md`:** update it the same way. For an item with `nextSync`, end its line with "(next sync)".
3. **`sync-state.json`:** add every new inbox ID to `handledLogs.inbox`, and set `runs.inbox` to `{ "lastRunAt": "<now, with UTC offset>", "ok": true }`. Keep everything else. Don't mark logs of any other kind as handled.
4. Run `node .hudfit/validate.mjs` and fix any errors.
5. Commit with a message like `inbox: 2030-01-15`, and push to `main`, as described in `CLAUDE.md`.
6. Reply in a few lines: a one-line summary of each answer, what waits for the next full sync, and whether the push to `main` worked.
