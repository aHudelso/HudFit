---
description: Read what's new from the phone, update the bio, exercises and goals, and reply
---

Run a HudFit sync. Follow `CLAUDE.md` throughout.

This version handles **personal updates, workout logs, goals and inbox messages**. Workout plans, nutrition targets and schedules come in later versions, so don't write those files yet.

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
| `logs/inbox/` | `handledLogs.inbox` |

Ignore entries that a later entry deletes or replaces, but still mark both as handled.

Then read `goals.json`, `profile/about-me.md`, `profile/facts.json`, `profile/questions.json`, `libraries/exercises.json`, `coach/goal-progress.json` and `coach/inbox-status.json`.

## 3. Update the bio (if there are new updates)

Do this first, because everything else depends on it. Work through the updates from oldest to newest, by `loggedAt`. **When two conflict, the newer one wins.**

1. **`profile/facts.json`:** record the structured facts, and set `updatedAt`. Keep facts the updates don't contradict. Leave out anything unknown rather than guessing. Include medication names and doses exactly as given.
2. **`profile/about-me.md`:** rewrite the bio in plain, friendly English, addressed to the user as "you". Start with `# About me`, then use these `##` headings, skipping any you know nothing about: **Snapshot, Goals in context, Weekly rhythm, Nutrition, Health & medications, Training background, Recovery & lifestyle, What Claude is watching**. Use short paragraphs and simple bullet lists only (no tables, links or images). Keep it to about a page. Use only what the user has told you.
3. **`profile/questions.json`:**
   - An update with a `questionId` answers that question, so mark it `answered`.
   - Ask about gaps that would change your advice, such as allergies, injuries, or when the user can train. Have **no more than 3 open questions**, most useful first. Don't repeat one that was already answered or dropped.

## 4. Review workouts (if there are new ones)

1. **Match the exercises.** For each exercise not yet in `libraries/exercises.json`, matching by `id`, `name` or `aliases`, add it. This teaches the app the user's own names.
   - If the log has an `exerciseId`, use it as the `id` exactly, because the app already uses it.
   - If the user typed their own name for an exercise that's already in the library, add their wording to its `aliases` instead of making a duplicate. Don't give two exercises the same alias.
   - If you can't tell what it is ("the hip machine by the window"), ask through `profile/questions.json`, and leave it out for now.
2. **Read every note** on every set, exercise and workout. Pain comes first: follow the pain rule in `CLAUDE.md`, and add lasting problems to `profile/facts.json`.
3. **Weigh-ins:** update the current weight in `profile/facts.json` if there's a field for it. One reading isn't a trend.
4. Mention one specific thing from the workouts in your coach note, such as a set that beat last time. Compare only with logs you've actually read.

`logs/` is never edited, even to fix a typo.

## 5. Goals (if there are any, or the phase isn't set)

Update `coach/goal-progress.json`:

- One entry per **active** goal. Judge progress from workout logs and what the user has told you. Meals and Garmin data aren't available yet. Without enough to go on, such as fewer than 3 workouts with that lift, use `"trend": "unknown"` and a short, useful summary, such as what you'll track. Never invent progress.
- **`suggestedPhase`:** include it only if `phase` is null or clearly works against the top goals. Explain why in a sentence, following `.hudfit/science.md`. Otherwise remove it.

## 6. Reply to the inbox

For each new message:

- **Question:** answer it directly in a few sentences.
- **Idea, bug or lifestyle change:** acknowledge it and briefly suggest solutions. Don't promise that anything will be built.

Then:

1. **`coach/inbox-status.json`:** add an item with the `inboxId`, `status`, `reply` and `updatedAt`. Use `done` if a question is fully answered, otherwise `summarized`. Keep all existing items.
2. **`coach/backlog.md`:** for anything not `done`, add a line with the date, ID, summary and status. Keep it readable.

If a message is really about the user's life ("I hurt my shoulder"), treat it as a personal update in step 3 too.

## 7. Leave a note

If anything was new, add **one** coach note at `coach/notes/YYYY-MM/<new id>.json` with `kind: "coach"`. Say in a sentence or two what you did. Set `showUntil` to 2 days from today. If nothing was new, don't add one.

## 8. Record the sync

In `sync-state.json`, set `runs.sync` to `{ "lastRunAt": "<now, with UTC offset>", "ok": true }`. Add every new ID to its `handledLogs` list. Keep everything else.

## 9. Check, save and report

1. Run `node .hudfit/validate.mjs` and fix any errors.
2. Commit and push to `main`, as described in `CLAUDE.md`.
3. Reply with a short report: what changed in the bio, what you noticed in the workouts, any questions you have, your inbox replies, and whether the push to `main` worked.
