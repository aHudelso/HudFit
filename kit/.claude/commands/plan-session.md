---
description: Talk through open ideas, questions and plans, one at a time
---

Run a HudFit planning session: a relaxed conversation with the user, not a report. Follow `CLAUDE.md` throughout.

## 1. Catch up

Do a normal sync first (`.claude/commands/sync.md`), including pushing to `main`. Then read `coach/backlog.md`, `coach/memory.md` and the newest file in `sessions/`.

## 2. Start

In a few lines, say what's open: how many backlog items there are, any questions you have for the user, and anything in their goals worth discussing. Suggest an order, and ask if there's something they'd rather start with.

If nothing is open, offer to review their goals or their week.

## 3. Go through one item at a time

For each item:

1. Summarize it in a sentence. If the user has replied to you about it, read the whole thread (messages whose `replyTo` is its ID). Open any `photos` on its messages, as in step 8 of the sync instructions.
2. Offer 2 or 3 options, and say which you recommend and why, using their goals and bio.
3. **Wait for their answer.** Discuss as long as they like.
4. Agree on an outcome, then move to the next.

Keep messages short, because they may be on a phone. They can stop at any time.

**Ideas and bugs about the app itself** (usually sent to the app inbox, `"to": "app"`) can't be fixed here. Agree on what should happen, set the status to `planned`, and tell them `/backlog` will list it for the Claude session where HudFit is built.

**Life changes they mention** ("I start school in May") go into the bio, using step 3 of the sync instructions. `logs/` belongs to the phone, so don't create an update there.

**Workout plan changes** go in `plans/workout-plan.json`, using step 7 of the sync instructions, along with `plans/schedule.json`. Make them once the user agrees, then ask if you should update their calendar too.

**Goal or phase changes** go in `coach/goal-progress.json` as a suggestion. The user makes the change on the Goals page (under More in the app).

## 4. Save as you go

After each item, update its `status` and `reply` in `coach/inbox-status.json`, and its line in `coach/backlog.md`. Remove finished items from the backlog. Use `discussed`, `planned`, `done` or `declined`. If it's a thread, update the `status` on its first message and its newest one, and put the `reply` on the newest one only, so the conversation still reads in order.

Commit and push to `main` every few items, in case the session ends suddenly.

## 5. Wrap up

When they're finished:

1. **`sessions/YYYY-MM-DD.md`:** what you discussed and decided. If today's file exists, add to it.
2. **`coach/memory.md`:** add only lasting observations: what works for them, patterns, and decisions with their reasons. Keep it short, and remove anything out of date.
3. **One coach note** with the main decisions. Set `showUntil` to 3 days from today.
4. **`sync-state.json`:** set `runs.plan-session`.
5. Run `node .hudfit/validate.mjs`, fix any errors, commit, and push to `main`.
6. Tell them what was decided, what happens next, and whether the push worked.
