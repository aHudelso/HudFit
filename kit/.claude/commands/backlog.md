---
description: Summarize open requests about the HudFit app itself, with no personal data, to paste where the app is built
---

Summarize the user's open requests for changes to the HudFit app. Follow `CLAUDE.md` throughout.

The user copies your summary into a different Claude session, the one that builds the app. That code is **public**, so the summary must contain **no personal data**. This command only reads: don't change, commit or push anything, and don't run the `.hudfit/` scripts.

## 1. Get the latest

```
git fetch origin main && git checkout main && git pull --ff-only origin main
```

If `main` can't be checked out, work from `origin/main` on the branch you have.

## 2. Find the open app requests

Read `coach/backlog.md` and `coach/inbox-status.json`. Then, in `logs/inbox/`, read the messages those mention, plus any message sent to the app inbox (`"to": "app"`) or tagged `idea`, `bug` or `ui` that has no item in `coach/inbox-status.json` yet. Read whole threads: a message with a `replyTo` belongs to the thread that starts with that ID.

Keep a thread if:
- **It's about the app itself:** a screen, button, feature, bug, wording, layout, or how a sync command behaves.
- **It's unresolved:** its status isn't `done` or `declined`, and nothing later in the thread settles it.
- **It hasn't been handed off already:** its first item in `coach/inbox-status.json` has no `handedOffAt`, or the user has written in the thread since then. A message that a later entry deletes doesn't count. If one replaces another, use the newer one.

Leave out coaching, including every message sent to the coach (`"to": "coach"`): questions about training, food, recovery or life, and changes to the user's own plan or targets. Those are for `/sync` and `/plan-session`.

## 3. Write each item without personal data

Describe what the app should do for **any** user, not what happened to this one. Leave out:

- Names, emails, usernames, repo names, and any people, places, employers or schools.
- Body stats, health conditions, injuries, medications, and diet details tied to the user.
- Real numbers from their logs: weights, lifts, macros, sleep, heart rate, steps.
- Dates and times from their life, schedules, routines and trips.
- IDs from the logs, and quotes from messages.
- Photos and photo paths. If a photo explains the request, such as a screenshot of a screen, describe in words only the part of the app it shows.

Use general wording ("a meal logged while traveling" rather than where), or a made-up example that's clearly an example. If an item can't be described without personal data, describe the general need instead. If even that isn't possible, leave it out and count it in the note after the summary.

Also include:
- Choices the user and Claude already settled in the thread, such as "keep the current layout", so they aren't asked again.
- Anything still undecided, as an open question.

## 4. Print it

Before you print anything, check every line once more against the list in step 3.

Reply with one code block, so it's easy to copy, in this shape:

```
HudFit app changes from my backlog (<today's date>)

1. <Short title> (<bug or idea>)
   - What: <what should change, in a sentence or two>
   - Why: <the problem it solves, in general terms>
   - Decided: <choices already made, or "nothing yet">
   - Open: <questions to settle, or "none">

2. ...

Where a choice is still open, suggest a default and confirm it with me before building that part. When finished, list what changed in files Claude reads or writes in the data repo.
```

Put bugs first, then ideas, and the oldest of each first.

After the block, in a line or two:
- How many items it has.
- How many you left out because they couldn't be written without personal data, if any.
- Tell the user to paste it into the Claude session where HudFit is built. After that, `/backlog-clear` removes the handed-off items from the backlog. Once the changes are live, they can tell Claude in the inbox, so the next `/sync` can close those items.

**If nothing is open,** say so in a line, with no code block.
