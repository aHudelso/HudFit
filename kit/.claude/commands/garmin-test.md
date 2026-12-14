---
description: Check whether Claude can read the user's Garmin data from this session
---

Test the Garmin connection. Don't change, commit or push anything.

1. Run `git fetch origin main && git checkout main && git pull --ff-only origin main`, then `node .hudfit/garmin.mjs --test`.
2. Tell the user the result in plain language, in a few lines: whether it worked, which numbers were found, and which weren't. If it didn't work, give them the fix from the `RESULT` line.
   If the strength activity file couldn't be downloaded, say that HudFit can't make Garmin Connect files with their sets for now, but everything else works.

Never print the Garmin key, look at it, or ask for it in chat. Don't list the environment's variables. If the key needs changing, the user does that in the environment's settings.

If `.hudfit/garmin.mjs` doesn't exist, tell the user to open HudFit, tap **New Claude instructions** at the top of the screen, and try again in a new session.
