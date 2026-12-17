---
description: After a /backlog handoff, remove the planned app requests from the backlog, with the user's OK
---

Tidy the backlog after the user has pasted a `/backlog` summary into the Claude session where HudFit is built. Follow `CLAUDE.md` throughout.

The app changes that were handed off are now with the build session, so the backlog should show only what's still open. **Change nothing until the user says OK** in step 3.

## 1. Get the latest

```
git fetch origin main && git checkout main && git pull --ff-only origin main
```

If `main` can't be checked out, work from `origin/main` on the branch you have.

## 2. Sort the backlog

Read `coach/backlog.md` and `coach/inbox-status.json`. For each line in the backlog, read its thread in `logs/inbox/` if you need to: a message with a `replyTo` belongs to the thread that starts with that ID.

**Remove** a line only if all of these are true:
- **It's about the app itself:** a screen, button, feature, bug, wording, layout, or how a sync command behaves. It was sent to the app inbox (`"to": "app"`), or it's an older message that's clearly about the app.
- **Its status is `planned`.** The thread's first message's item in `coach/inbox-status.json` has `"status": "planned"`.
- **Nothing is still being discussed:** the user hasn't sent a message in the thread since your last reply.

**Keep** every other line, including:
- Items **on hold** or still being discussed (`new`, `summarized` or `discussed`), whatever the backlog line says.
- Coaching items, such as a change to the user's plan, even if they're `planned`. Those belong to `/sync` and `/plan-session`.

## 3. Ask first

Show the user, in a short list:
- **To remove:** each item's one-line summary from the backlog.
- **To keep:** each item's summary and why it stays (on hold, still being discussed, or coaching).

Ask: "Remove these from the backlog?" Then **wait for their answer.**
- **Yes:** go to step 4.
- **They want some kept:** remove only the rest. Ask again if it isn't clear which.
- **No:** stop without changing anything.

**If nothing is planned,** say so in a line, and stop without committing.

## 4. Save

1. **`coach/backlog.md`:** delete the removed lines. Keep everything else exactly as it was, including the heading.
2. **`coach/inbox-status.json`:** for each removed item, add `"handedOffAt": "<now, with UTC offset>"` to its thread's first item, so `/backlog` doesn't list it again. **Don't change its `status`:** it stays `planned` until the user says the change is live in the app, when `/sync` marks it `done`. Keep all other items as they are.
3. Run `node .hudfit/validate.mjs` and fix any errors.
4. Commit with a message like `backlog-clear: 2030-01-15`, and push to `main`, as described in `CLAUDE.md`.
5. Reply in a line or two: how many items you removed, how many are still open, and whether the push to `main` worked.
