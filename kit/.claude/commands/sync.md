---
description: Read new messages from the phone and reply
---

Run a HudFit sync. Follow `CLAUDE.md` throughout.

This is an early version: it handles **inbox messages only**. Workouts, meals and plans come in later versions, so don't write those files yet.

## 1. Get the latest

```
git fetch origin main && git checkout main && git pull --ff-only origin main
```

If `main` can't be checked out, work from `origin/main` on the branch you have.

## 2. Find what's new

Read `sync-state.json` and list the files in `logs/inbox/`. A message is new if its ID isn't in `handledLogs.inbox` (a missing list means none have been handled). Ignore messages that a later entry deletes or replaces, but still mark both as handled.

**If nothing is new,** update `sync-state.json` (step 4) and skip to step 5. Don't add a note.

## 3. Reply

Read `goals.json`, `profile/about-me.md`, `profile/facts.json` and `coach/inbox-status.json`. Then for each new message:

- **Question:** answer it directly in a few sentences.
- **Idea, bug or lifestyle change:** acknowledge it and briefly suggest solutions. Don't promise that anything will be built.

Write three things:

1. **`coach/inbox-status.json`:** add an item with the `inboxId`, `status`, `reply` and `updatedAt`. Use `done` if the question is fully answered, otherwise `summarized`. Keep all existing items.
2. **`coach/backlog.md`:** for anything not `done`, add a line with the date, ID, summary and status. Keep it readable.
3. **One coach note** at `coach/notes/YYYY-MM/<new id>.json`, with `kind: "coach"`. Say in a sentence or two what you replied to. Set `showUntil` to 2 days from today.

## 4. Record the sync

In `sync-state.json`, set `runs.sync` to `{ "lastRunAt": "<now, with UTC offset>", "ok": true }` and add every new ID to `handledLogs.inbox`. Keep everything else.

## 5. Check, save and report

1. Run `node .hudfit/validate.mjs` and fix any errors.
2. Commit and push to `main`, as described in `CLAUDE.md`.
3. Reply with a short report: how many messages you handled, your replies, and whether the push to `main` worked.
