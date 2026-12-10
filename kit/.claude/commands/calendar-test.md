---
description: Check whether Claude can use the user's Google Calendar from this session
---

Test the Google Calendar connection. Only look: don't add, change or delete any event, and don't commit or push anything.

1. Look for the Google Calendar connector's tools, such as `list_calendars` and `create_event`. They may need to be loaded first.
2. If they're there, list the calendars, then the events in the next 14 days on the user's main calendar.
3. Tell the user, in a few lines:
   - Whether Claude can **read** their calendar, and how many events it found. Don't list the events.
   - Whether there's a calendar named **HudFit**. If not, they need to make one (Part 8 of HudFit's setup instructions).
   - Whether `create_event` is available, so Claude can **add** events. Don't try it.

If the tools aren't there, tell the user to connect Google Calendar at claude.ai/customize/connectors, check that it's turned on for Claude Code sessions, and try again in a **new** session.
