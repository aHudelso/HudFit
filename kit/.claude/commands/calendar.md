---
description: Put the planned week on the user's HudFit calendar
---

Update the user's HudFit calendar. Follow `CLAUDE.md` throughout.

**Sending `/calendar` is the user's OK** to make the changes their app shows as waiting, and only those. The app's **Update my calendar** button sends it, followed by the time the app's schedule was last updated. If they asked for something else as well ("/calendar, but skip Thursday", "add meal prep on Sunday at 2"), do what they asked. If it's unclear, ask.

## 1. Get the latest

```
git fetch origin main && git checkout main && git pull --ff-only origin main
```

If `main` can't be checked out, work from `origin/main` on the branch you have.

Read the calendar again, using "Read the calendar" in step 2 of `.claude/commands/sync.md`. Then run `node .hudfit/schedule.mjs`:

- **If the message has a time, and it isn't `updatedAt` in `plans/schedule.json`,** the user saw an older schedule. List what's waiting now, and wait for their OK.
- **`waitingForOk`** lists what to add, move and remove. The blocks are in `plans/schedule.json`.
- **`problems`**: if one involves a change you're about to make, such as a new conflict, ask about that one, and go ahead with the rest.
- **`changedByUser`**: the user's own changes win. Update the blocks to match first.

If nothing is waiting and they didn't ask for anything, say so and stop.

## 2. Make the changes

Use the Google Calendar connector. **Only touch the calendar named "HudFit".** Give its ID as `calendarId` every time, because leaving it out means their main calendar. If there's no calendar with that name, stop and tell them how to make one. Don't use another calendar instead.

| Waiting | Do this | Then, in `plans/schedule.json` |
|---|---|---|
| **add** | Create the event | Set `calendarEventId` to the new event's ID, and `status` to `confirmed` |
| **move** | Update the event that has that `calendarEventId` | Set `status` to `confirmed` |
| **remove** | Delete the event that has that `calendarEventId` | Delete the block |

For every event:

- **Title:** the block's `title`. **Description:** one short line at most, such as "30 min easy. From HudFit." Leave out health details: medications, conditions, weight, sleep or recovery.
- **Times:** local time with no UTC offset, and `timeZone` from `settings.json`.
- **Reminder:** `overrideReminders` with one `popup`, 30 minutes before, unless `preferences` in `profile/facts.json` says otherwise.
- **Never** invite anyone, add a video call, or make it repeat. Set `notificationLevel` to `NONE`.
- **Never add it twice.** If the HudFit calendar already has an event with the same title and start time, use that one's ID.

Put anything new they asked for in `plans/schedule.json` as a `commitment`.

If a change doesn't work, leave that block as it was and carry on.

## 3. Save

1. Set `updatedAt` in `plans/schedule.json`.
2. Run `node .hudfit/validate.mjs` and fix any errors.
3. Commit and push to `main`, as described in `CLAUDE.md`. Do this even if only some changes worked, so nothing gets added twice next time.
4. Reply in a few lines: what's on the calendar now, anything that didn't work, and whether the push to `main` worked.
