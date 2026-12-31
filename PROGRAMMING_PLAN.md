# HudFit — Programming Plan

> **Status: Phase 5 is built** and ready for you to test. Phases 1 to 4 are done.
>
> **Revision 5 (2026-12-09).** Your Section 4 answers are worked in, the morning Garmin sync is now manual, and there is a new **Help module** (Section 5.7). Personal details were made generic because this file will be public.

---

## 1. What we're building

HudFit is a personal **lifestyle and fitness web app for iPhone**, with Claude as **personal assistant and health coach**. It works like a premium fitness app, with Claude as the coach behind it. It:

- Logs **strength workouts** like a training notebook: exercise on the left, each set as reps × weight on the right, a note on any set, effort (RPE) per exercise, and "how strong did I feel" at the end. Total workout volume is tracked over time.
- Logs **meals by description**. It shows daily **calorie, protein, carb and fat** rings that update immediately for known foods, and suggests foods to close any gap ("You need 50 g protein: 160 g cooked chicken or 190 g lean beef…").
- Stores **goals** in priority order, plus an **About me bio** that Claude writes and keeps current from your personal updates (schedule, diet, medications, preferences).
- Pulls **Garmin** sleep, HRV and stress data: sleep when you start the morning sync, daily stats automatically every evening. It keeps **its own training status** for lifting, because Garmin doesn't track weightlifting well.
- Plans your week around **Google Calendar**, and puts workouts and other things you commit to on your calendar, which gives you phone reminders.
- Has a **Claude inbox** (Feedback module) for ideas, questions and bugs. Each item is acknowledged at sync and worked through in planning sessions.
- Gives **science-based recommendations**, with the sources visible in the app.
- Has a **Help module** that explains acronyms and how to use the app.
- Needs **no always-on server**. The phone logs. Claude Code, started from your iPhone or your personal computer, does the thinking at sync.

### Guiding principles

1. **Phone = capture, Claude Code = thinking.** The app logs everything offline. Interpretation and planning happen in Claude Code sync sessions, in the cloud (started from your iPhone, even over cellular) or on your personal computer.
2. **Instant things are computed on the phone.** The next set's weight, the macro rings, and "how much chicken do I need?" are worked out on the phone from rules and food data that Claude keeps up to date.
3. **Data stays in plain files.** Readable JSON and Markdown in a private git repo, so every change has history, and nothing personal is stored on any computer.
4. **Separate writers.** The phone adds logs and owns your goals and settings. Claude writes everything else. Two writers never edit the same file, so sync conflicts can't happen.
5. **Modular and multi-user ready.** Features are modules behind one interface. Nothing about you is built into the code, so others can later use the same app with their own data (Section 2.1).

---

## 2. Architecture

```
┌──────────────────────────┐      GitHub REST API       ┌──────────────────────────┐
│  iPhone                  │  ───── push logs ─────▶   │  hudfit-data  (PRIVATE)  │
│  HudFit web app (PWA)    │  ◀──── pull plans ─────    │  your JSON + Markdown    │
│  works offline           │                            └────────────▲─────────────┘
│                          │                                         │ clone / commit / push
│  Claude app ── starts ──────────────────┐                          │
└──────────────────────────┘              ▼                          │
                                ┌─────────────────────────────────────┴──┐
                                │  Claude Code session (cloud or your     │
                                │  personal computer)                     │
                                │  /sync · /sync-food · /plan-session     │
                                │  /morning  + scheduled evening run      │
                                │  + Garmin data + Google Calendar        │
                                └────────────────────────────────────────┘
```

### 2.1 Repositories, and other users later

| Repo | Visibility | Contents | Hosting |
|---|---|---|---|
| `HudFit` (this folder; replaces the code in your existing HudFit repo) | Public | App code, schemas, sync playbooks, science and help pages. **No personal data, ever.** | GitHub Pages (free), deployed by GitHub Actions |
| `hudfit-data` | **Private** | Your logs, goals, bio, plans, coach notes, food library | Not hosted. The app reads and writes it through the GitHub API. |

**Why not one repo on Cloudflare:** one Cloudflare repo would hold everyone's data together, which doesn't work for your plan to share the app later. With GitHub Pages plus private repos, each person is separated by GitHub's own permissions, and it costs nothing.

**Reusing the existing HudFit repo:** the old code gets a git tag first so it stays recoverable, then this project replaces it. Pages switches to GitHub Actions deployment. The address keeps the repo's exact capitalization (`/HudFit/`), so the build has to match it. The original `ProjectPlan.docx` and `_archive_/` stay out of the public repo.

**Family and friends (later, not Phase 1):** they'll use the **same public page** with **their own private repo**:
1. They create a free GitHub account and an empty private data repo. HudFit fills it with starter files when they connect.
2. They make their own token (Section 2.2) and enter their repo name and token in HudFit's setup screen. Their phone only ever talks to their repo.
3. For sync, each person needs **their own Claude account with Claude Code**, plus their own Garmin and calendar connections. Their data never touches yours.

v1 is built for this from the start (no hard-coded names, repo chosen at setup). The **setup guide** (`docs/setup-guide.md`) walks a new user through it in plain language. It's linked from the app's first screen, and covers linking Claude or another AI assistant. Only Claude has been tested.

### 2.2 How the phone talks to the data

- The app is a **Progressive Web App (PWA)**: open the site in Safari, tap Share → "Add to Home Screen", and it opens full-screen like a native app and works offline.
- **IndexedDB** on the phone holds working copies. Every new log is saved on the phone first, then queued in an **outbox**.
- When online, the outbox **pushes** logs to `hudfit-data`. A batch is sent as one commit through GitHub's Git Data API, to keep history tidy and stay well under rate limits.
- When it's opened, or when you tap the status, the app **pulls** the latest plans, targets, bio and coach notes.
- A status chip shows "3 items waiting to upload" or "Synced 2 min ago".

**Does the GitHub API work from an iPhone web app? (D2)** Yes. GitHub's REST API (`api.github.com`) accepts requests from web pages (it supports CORS), and Safari and home-screen web apps can call it with a token like any other website. Known limits are manageable: 5,000 requests/hour per token, and files over 1 MB need a different download call. **Phase 1 starts with a quick test on your actual iPhone** (push a file over cellular, read it back) before anything is built on top.

**What you need to set up for the API:** there is nothing to install or host. GitHub's API is already running for every account. Your only step is making a token and pasting it into the app, which `setup_instructions.md` walks through click by click.

#### How the token keeps your data private ("empty shell")

The website and your data are in two separate places:

- **The website** (GitHub Pages) is only the app's *code*: screens, buttons, logic. It's the same for everyone and contains no data. Opening the URL is like getting a blank notebook.
- **Your data** is in a **private** repo. GitHub shows it only to requests that carry permission.
- **The token** is a password-like key you make once in GitHub settings and paste into HudFit's setup screen **on your phone**. It's stored only in that phone's app storage. It's never in the website's code and never committed anywhere.
- On **your** phone, the app attaches the token to each request, so GitHub returns your plans and accepts your logs. When **someone else** opens the URL, there's no token: they see the setup screen, and any request for your data is refused by GitHub.

Why the token is safe to keep on the phone:
- **Fine-grained:** it works only on your `hudfit-data` repo, and only for file contents. It can't reach other repos or account settings, and it can't delete the repo.
- **Expiring:** you pick an expiry (for example a year), and the app warns you before it runs out.
- **Revocable:** lose your phone? Delete the token in GitHub and it stops working instantly. Your data is safe in the repo.
- Settings never shows the token again after it's saved, and has a "Forget token" button.

### 2.3 Sync: commands, schedule, and where it runs

Sync commands are Claude Code slash commands that **HudFit installs in your private `hudfit-data` repo**, along with Claude's coaching rules, the schemas and a validator. Together they're called the **kit** (source: `kit/`), and when they change the app shows a "New Claude instructions" banner at the top of every screen; tapping it installs them. Syncs open **only** the private repo, so personal data can't end up in the public one. They run the same way in either place:
- **Cloud session:** in the Claude iOS app → Claude Code → session on `hudfit-data`. Works over cellular, and your computer can be off.
- **Personal computer:** Claude Code on that machine.

Nothing personal is stored on either one. Each session clones `hudfit-data`, works, pushes, and is done. **Your work computer is only for developing the app** and never handles personal data.

| Command | Use | What Claude does | Speed |
|---|---|---|---|
| **`/sync-food`** | Several times a day, as your nutrition coach | Reads new meal logs only. Itemizes unrecognized meals into macros, updates the food library, refreshes today's remaining macros, the "close the gap" suggestions and the nutrition overview, and gives a short coaching note. Doesn't look at workouts. | Fast, about a minute after the session starts |
| **`/sync`** | Daily or whenever you like (full) | Everything below. | A few minutes |
| **`/inbox`** | When you want inbox answers without a full sync | Answers new inbox messages only, and leaves anything that needs a full sync marked for the next one. | Fast |
| **`/backlog`** | When you want app changes built | Read-only. Lists unresolved requests about the app itself (ideas and bugs from the inbox and `coach/backlog.md`), rewritten with no personal data, as one block to paste into the session that builds this public repo. | Quick |
| **`/backlog-clear`** | After pasting a `/backlog` summary | Shows the planned app requests it will remove from `coach/backlog.md` and the ones it keeps (on hold, still discussed, coaching), and waits for an OK. Marks them `handedOffAt` in `coach/inbox-status.json` so `/backlog` skips them, without changing their status. | Quick |
| **`/plan-session`** | When you have time (usually on a computer) | Goes through the **feedback backlog one item at a time**, plus lifestyle and program changes. Saves decisions. | Conversation |
| **`/morning`** | **You start it** after you wake up and your watch has synced to your phone | Pulls last night's Garmin sleep, HRV, Body Battery and resting HR, plus final numbers for yesterday. Adjusts **today's** workout if recovery is poor. Posts the morning card. | Quick |
| **`/garmin`** | **You start it**, any time of day | Pulls the day so far: activities, steps, heart rate, stress and Body Battery. Leaves sleep, recovery and the workout to `/morning`, and writes no coach note. Shows on Today as "Today so far" ("This evening" after 8 pm). | Quick |
| **Evening run** (scheduled) | Automatic, **9:00 pm** every day | Pulls the day's Garmin stress, Body Battery, steps and intensity minutes. Posts the evening snapshot. | Automatic |

The evening run uses a Claude Code scheduled cloud task. The morning is manual so it never reads an unfinished night of sleep. If you skip it, the next `/sync` or evening run fills in the missing sleep data. (A web app on its own can't talk to Garmin: the data has to be fetched during a Claude Code run.)

**The full `/sync` loop:**
1. Clone or pull `hudfit-data`. Collect everything new since the last sync.
2. Pull outside data: Garmin (last 4 weeks, to fill gaps) and Google Calendar (next 14 days).
3. **Update the bio first:** merge personal updates into `profile/about-me.md` and `profile/facts.json`. Add or close Claude's questions.
4. **Nutrition:** same as `/sync-food`, plus review of recent days and adjustment of targets against the weight trend.
5. **Training:** review workouts (volume per workout and per muscle group, RPE, "how strong I felt" scores, notes on sets), update training status, PRs, streaks and the deload check. Write **next week's workout plan**, including **run days** and progression rules.
6. **Schedule:** propose the week around calendar, work and school. **After you say OK**, add the workouts and things you commit to as calendar events (Section 2.5).
7. **Claude inbox:** acknowledge each new item with a short summary of possible solutions or answers, and add it to `coach/backlog.md` for the next planning session.
8. Check every written file against the schemas, commit, push, and reply with a short report.

**One-time cloud setup (Phase 1):** connect Claude to `hudfit-data` on GitHub. A dedicated HudFit cloud **environment** for sync credentials is created in Phase 6, never in a repo. The sync command tells Claude to push to `main`, because the phone only reads `main`. Your first cloud sync tests this.

**Starting sync from the app:** the **Sync button** opens the Claude app with your repo and command filled in, and you tap send. A button that syncs without leaving HudFit isn't possible: Claude's service doesn't accept that request from web pages (tested in Phase 1). The fallback is opening the Claude app and typing the command.

### 2.4 Garmin data (D7)

**HudFit uses Garmin's official [Personal API](https://developer.garmin.com/gc-developer-program/personal/personal-api/)**, which lets an individual read their own data. It opened to individuals in October 2026, and replaces the original plan to use an unofficial Python library, whose logins Garmin had started blocking.

- **What it has:** sleep score and duration, HRV, Body Battery, stress, resting HR, steps, intensity minutes, VO2 max, and activities (runs).
- **What it doesn't have:** Garmin's training readiness and training status. HudFit estimates **recovery** and **cardio status** itself (`src/core/garmin.ts`).
- **How it works:** `.hudfit/garmin.mjs` trades the user's key for a 24-hour pass, downloads the last 4 weeks in 8 small requests, and saves one file per day. Activity names and GPS locations are never saved.
- **Activity files:** for each workout logged in HudFit in the last 7 days, the script also downloads the matching strength activity's file (.FIT) from the watch, once. `src/core/fit.ts` puts HudFit's exercises, reps and weights into the watch's sets in order, names the activity after the workout, clears every GPS position and keeps everything else. The copy goes in `external/garmin-files/` (listed in `external/garmin-files.json`), and the workout's page in the app offers it to save and import into Garmin Connect, after the user deletes the original. Garmin rejects planned-workout files, but accepts activity files. HudFit reads and writes FIT itself, because Garmin's SDK license doesn't allow passing it on.
- **The key:** each user makes their own. It's read-only and can be deleted any time, but anyone holding it could see their health data and run locations. It lasts up to a year.
- **Where the key lives:** in a cloud environment used only for HudFit, which can reach only Garmin and GitHub. First choice is a **network secret**, which Claude can't read. It may not work, because Garmin's sign-in needs two different headers on the same site. The fallback is an **environment variable**, which sessions in that environment can read. `/garmin-test` shows which one works.
- **Other risks:** Garmin doesn't publish usage limits, and can limit or change the service.
- **Fallback:** if a pull fails, the user can type in sleep score, hours and HRV status. The app never depends on Garmin to work.

### 2.5 Google Calendar (D8, D9)

- **Read:** next 14 days of events at `/sync`: work, school, travel, days off.
- **Write:** to a separate **"HudFit" calendar** you can hide or delete in one click. Calendar events are HudFit's **push notifications**.
- **What gets added:** workouts and runs you've confirmed, and things you tell Claude you're committing to ("I'm meal-prepping Sunday"). **No** planning-session events.
- **How:** first choice is the Google Calendar connector in Claude. If it isn't available in Claude Code cloud sessions, fall back to a small script using Google's Calendar API with your authorization stored in the HudFit cloud environment. **Checked:** Claude's documentation says connectors work in cloud sessions, and Google's says events can be added to any calendar you own, with reminders. `/calendar-test` confirms it with your account.
- **Your OK:** Claude asks at the end of `/sync`, or you tap **Update my calendar** in My week, which sends `/calendar`. Changes you make in Google Calendar win.
- **Privacy:** only event titles and times are saved.

### 2.6 Tech stack

| Concern | Choice | Reason |
|---|---|---|
| Build tool | **Vite** | Fast, outputs plain static files for GitHub Pages |
| Language | **TypeScript** | Catches data-shape mistakes. Schemas are shared with the sync side. |
| UI | **Svelte** | Small and quick on a phone. |
| Look | **Dark mode, blue accent**, easy to restyle later | D20 |
| Local storage | **IndexedDB** via `idb` | Offline, holds images |
| PWA | `vite-plugin-pwa` | Offline cache, home-screen install |
| Charts | **uPlot**, plus custom SVG rings | Light, mobile-friendly |
| Schemas | **JSON Schema** + `ajv` | One source of truth. A bad file blocks the sync commit. |
| IDs | **ULID** | Sort by time, safe to create offline |
| Food data | **USDA FoodData Central** (public domain), trimmed to about 300 common foods | Macros per 100 g, offline |
| Garmin | Garmin's Personal API, read during Claude Code sessions | Section 2.4 |
| Deploy | GitHub Actions → GitHub Pages | Free |

### 2.7 Data layout (`hudfit-data`, private)

```
hudfit-data/
├── settings.json                # PHONE WRITES: units (lb; food in g/oz), display prefs
├── goals.json                   # PHONE WRITES: ordered goals (priority = order) + current phase (cut/bulk/maintain)
├── profile/                     # CLAUDE WRITES, from your personal updates
│   ├── about-me.md              # the AI-written bio shown in the app
│   ├── facts.json               # structured: schedule, diet, meds, equipment, injuries, preferences
│   └── questions.json           # questions Claude wants you to answer
├── coach/                       # CLAUDE WRITES
│   ├── memory.md                # Claude's observations: what worked, patterns, past decisions
│   ├── backlog.md               # Claude inbox items + summaries + status, for planning sessions
│   ├── training-status.json     # the app's own training status + metrics
│   ├── goal-progress.json       # progress per goal, suggested phase
│   ├── inbox-status.json        # replies + status for each inbox item (shown in the app)
│   ├── streaks.json             # not used: the app works out streaks by itself
│   └── notes/                   # short messages shown on the Today screen
├── plans/                       # CLAUDE WRITES
│   ├── workout-plan.json        # next 7 days: lifts (sets × reps × weight, target RPE), run days
│   ├── nutrition-targets.json   # kcal / P / C / F, training-day vs rest-day
│   ├── meal-ideas.json          # suggestions to hit targets (D17-b)
│   └── schedule.json            # suggested daily schedule for the next 7 days
├── libraries/
│   ├── exercises.json           # exercises: muscle groups, equipment, your machine names
│   └── foods.json               # YOUR foods/meals + aliases ("normal shake"); beats the reference DB
├── logs/                        # PHONE WRITES ONLY (append-only, one file per entry, in YYYY-MM folders)
│   ├── workouts/…json           # per set: reps, weight, note; per exercise: RPE; end: strength 1–5
│   ├── meals/…json
│   ├── weighins/…json           # gym-scale weight at workout start
│   ├── checkins/…json           # optional morning / evening text
│   ├── updates/…json            # personal updates for the bio
│   ├── inbox/…json              # Claude inbox: ideas, questions, bugs, lifestyle
│   ├── favorites/…json          # requests to save a meal to your library
│   └── media/…jpg               # optional photos/screenshots
├── processed/                   # CLAUDE WRITES: interpreted logs (meals itemized). Workout numbers are calculated from the logs instead.
├── external/
│   ├── garmin/YYYY-MM-DD.json   # daily Garmin pull
│   └── calendar/next-14-days.json
├── sessions/YYYY-MM-DD.md       # CLAUDE WRITES: planning-session notes
└── sync-state.json              # CLAUDE WRITES
```

### 2.8 This repo's layout (`hudfit`, public, ready for GitHub)

```
hudfit/
├── README.md
├── PROGRAMMING_PLAN.md
├── setup_instructions.md        # Phase 1: step-by-step GitHub, token, phone and cloud setup
├── CLAUDE.md                    # Claude's role, rules, data contracts, safety rules
├── kit/                         # installed in each data repo: coaching CLAUDE.md + .claude/commands/
├── .github/workflows/deploy.yml # build + deploy; fails if personal-data paths appear
├── schemas/                     # JSON Schemas for every data file
├── scripts/                     # kit builder, validator, privacy check; later: garmin, food DB, calendar
├── tests/
├── docs/
│   ├── science.md               # evidence base with sources (also shown in the app)
│   ├── setup-guide.md           # short setup guide for new users (shown in the app)
│   ├── help.md                  # acronyms + how to use the app (shown in the Help module)
│   └── new-user-guide.md        # later: plain-language setup for friends
├── templates/hudfit-data/       # starter files the app adds to a new data repo
├── src/data/foods.json          # built-in foods
└── src/
    ├── app/                     # shell, nav, setup, shared state, sync status
    ├── core/                    # IndexedDB, outbox, GitHub client, ids, and the math: progression, volume, training status
    └── modules/
        ├── today/  goals/  workout/  nutrition/  inbox/  help/
        └── (later) progress/  recovery/
```

---

## 3. Decisions made

| # | Topic | Decision |
|---|---|---|
| D1 | Hosting | GitHub Pages (public app) + one private data repo per user. Multi-user ready, onboarding others comes later. |
| D2 | Phone → data | GitHub API with a fine-grained token. Works from an iPhone web app, tested first in Phase 1. |
| D3 | Where sync runs | Claude Code in the cloud (from your iPhone, over cellular) or your personal computer. Never the work computer for personal data. |
| D4 | Meals | Library and quick-add foods count instantly. Unrecognized meals are calculated by Claude at `/sync-food`. Live in-app Claude is a later option. |
| D5 | Sync cadence | `/sync-food` as often as you like, full `/sync` daily or as needed. Garmin: **manual `/morning`**, **automatic evening run at 9 pm**. Workouts planned **1 week** ahead. Volume tracked over 7–14 days. |
| D6 | Planning | Sync acknowledges each inbox item with a short summary and saves it to the backlog. `/plan-session` goes through the backlog one item at a time. |
| D7 | Garmin | Garmin's official **Personal API**, with the key stored in the HudFit **cloud environment** (Section 2.4). |
| D8–D9 | Calendar | Read with the connector (or API fallback). Claude proposes the week and writes workouts and commitments to a "HudFit" calendar **only after you say OK**. No planning-session events. |
| D10 | Set entry | Notebook-style table: exercise on the left, sets as reps × weight on the right, each set logged separately, a note button on every set. Total volume per workout. |
| D11 | Effort | **RPE 1–10 per exercise.** 10 = failure (0 reps left), 1 = easier than a warm-up. |
| D12 | Day rating | "How strong did you feel today?" 1–5, asked at the end of every workout. Low days don't lower future weights. |
| D13 | Training setup | Comes from the bio: gym access, days per week, session length and schedule. Claude picks the program style from your goals. |
| D14 | Running | Claude recommends run days with simple instructions ("30 min easy", "45 min tempo", "20 min intervals"). Runs are tracked by Garmin and pulled in. |
| D15 | Rest | **No rest timer.** Rest is "short / medium / long" (default medium) or a note. Plans aim for consistent sessions so you're in and out. |
| D16 | Units | Body weight and lifts in **lb**. Food in **g or oz**, whichever is more natural. |
| D17 | Meals | **(b) Meal ideas and recommendations** to hit targets. No meal-prep plans or shopping lists in v1. |
| D18 | Body weight | Weigh in at the gym at the start of a workout. Trend shown as a rolling average that drops old readings. |
| D19 | Home screen | Today: plan, diet summary, Claude's messages, Garmin morning data, **phase** (cutting / maintaining / bulking), and the app's own **training** and **cardio status**. |
| D20 | Look | Dark mode, blue, name "HudFit", placeholder icon until there's a logo |
| D21 | Lock | None for now |
| D22 | Friends / competitions | Not in v1 |
| D23 | Health information | **Full detail** (names and doses), in the private repo only. Claude plans around prescriptions but never advises on them. |
| D24 | Bio updates | Processed at full `/sync` (no live Claude in v1) |
| D25 | Phase and body stats | Given privately in the app's questionnaire at first sync, never in this file |
| D26 | Calorie targets | Same protein every day, more carbs on training days |
| D27 | Repos | Reuse the existing public HudFit repo and Pages site, replacing the old code. Create a new private `hudfit-data`. |
| D28 | Setup guide | A detailed `setup_instructions.md` ships with Phase 1 |
| D29 | Defaults | Svelte, Claude-chosen program style, gap suggestions that skip excluded foods. All can change as we go. |
| D30 | Help | A Help module that starts simple and grows each phase (Section 5.7) |
| D31 | Computers and Claude plan | App code can be pushed from any computer, including the work computer. Personal data goes phone → private repo → Claude → private repo → phone. Claude plan: **Pro**, with Claude Code on the iPhone. |
| Extras | | Garmin-driven morning and evening cards with optional text, the Claude inbox replacing "ask later", deload logic, travel mode (light runs, lighter weekends), streaks, export/backup, science page with sources. Weekly report card moves to the **Progress module**. |

---

## 4. Open questions

None right now. New ones will be listed here as they come up.

---

## 5. Module specifications

All modules share one interface (`routes`, `views`, `schemas`, `outbox handlers`, optional `todayCard`). Bottom tabs: **Today · Workout · Nutrition · Progress · More** (Goals and About me, Coach inbox, Claude inbox, Help, Setup guide, Science, Export, Settings). Goals moved to More when Progress was built.

**Banners** sit above every screen: "A new version is ready" (the app) and "New Claude instructions, tap to install" (the kit, when `.hudfit/kit.json` differs from the app's).

### 5.1 Today (home)
Top to bottom: today's schedule and plan, diet summary, status strip, morning card, evening card, Insights, streaks, then alerts, Claude's questions, Claude's messages and the sync buttons. The morning card starts folded to a one-line summary (recovery and sleep). The evening card and Claude's messages fold once they have content. Each section remembers whether it was left open.

- **Status strip:** current **phase** (Cutting / Maintaining / Bulking, set from goals, changeable by you), **training status** (the app's own, for lifting: *Productive · Maintaining · Overreaching · Recovering · Detraining*, from volume, RPE and performance trends) **cardio status** (the app's own, from VO2 max and recent cardio), and **recovery** in a word (*Recovered · Ease off · Take it easy*) once there's an estimate. Tapping recovery opens the morning card and scrolls to it.
- **Morning card** (from `/morning`; until then it shows a reminder to run it): sleep score and duration, HRV status, Body Battery, resting HR, recovery (the app's own estimate), plus "Today's workout was adjusted because…" when it was. Optional text box, "How do you feel?"
- **Today's plan:** workout or run card, schedule blocks, recovery block on rest days.
- **Diet summary:** four rings and the remaining macros. Tap to open Nutrition. "Close the gap" is only on the Nutrition screen.
- **Muscle recovery** (Today and Training): a front and back body map colored by each muscle's estimated fatigue (`src/core/recovery-map.ts`). Each set adds fatigue to its main muscles (half to assisting ones), weighted by RPE, and fatigue halves every 24 hours, so recovery takes about 1, 2 and 3 days after 3, 6 and 12 hard sets.
- **Show summary** (bottom of Today): a pop-up of yesterday's workouts, food, weight, Garmin numbers and evening note.
- **Insights** (below the evening card): HudFit's own Garmin trends for steps, sleep score, sleep, HRV, resting HR, stress, Body Battery and intensity minutes. Each shows its daily average over 3 days, 1 week (default), 2 weeks or 1 month, and the % change against the user's normal (their average over the 4 weeks before that period), colored by whether the change is healthy. All-day numbers count finished days only. Hidden without Garmin data.
- **Claude's messages:** latest coach note, inbox replies, open questions from Claude.
- **Evening card** (from the scheduled run, or `/garmin` earlier in the day, when it's titled "Today so far" until 8 pm): the day's stress, Body Battery, steps and intensity minutes, plus an optional "How was today?" text box.
- Sync status chip.

### 5.2 Goals (Goals + About me)
**Goals**
- Create, edit and archive goals: title, type (strength, physique, endurance, weight, nutrition, habit), optional target and date, and a "why" note. **Drag to set priority.**
- The current **phase** (cut / maintain / bulk) lives here. Claude suggests one from your goals, and you can override it.
- Progress per goal, as reported by Claude.

**About me: personal updates → AI-written bio**
- **Update box:** "What's new with you?" Write anything, any time (schedule changes, foods to avoid, medications, injuries, work or school). Each update shows "📝 Will be added to your bio at next sync."
- At full `/sync`, Claude rewrites:
  - `about-me.md`, the bio shown in the app. Sections: **Snapshot · Goals in context · Weekly rhythm · Nutrition · Health & medications · Training background · Recovery & lifestyle · What Claude is watching.**
  - `facts.json`, the same facts in structured form, which the app uses directly. For example, dairy foods drop out of suggestions, and workouts are placed only in your preferred windows.
- **Newer updates win.** Git history keeps every earlier version. To fix the bio, you write a correction as a new update, so the bio is always Claude's writing from your words.
- **Claude's questions** appear here when something is missing ("What time does your Monday class end?"). Answers become updates.
- **Starter questionnaire** on first use: schedule, diet, health, training history, gym access, body stats, starting phase.
- Every sync reads goals, bio and facts **first**. Every plan includes a short "why this fits you" note.

### 5.3 Workout: the notebook
- **Plan view:** this week's sessions, including run days ("Thu: 30 min easy run"). Today's session opens straight into logging.
- **Weigh-in prompt** when a workout starts: "Gym scale weight (lb)?" Optional, one field.
- **Logging table, notebook style:**

  ```
  Exercise                         Sets (reps × lb)                       RPE
  Leg press (machine #4)           12×180  10×200  8×200   [+]            8
  Incline DB press                 10×50   10×50   9×50    [+]            9
  Lat pulldown                     12×120  12×120  [+]                    –
  ───────────────────────────────────────────────────────────────────────────
  Total volume: 14,860 lb     Rest: ○ short ● medium ○ long
  ```

  - Planned sets are pre-filled. Tap a set to confirm it or change its reps or weight. **[+]** adds a set. Each set is stored separately.
  - **💬 note on every set** (tap and hold, or the note icon): "felt pinch in shoulder", "used straps", "partner spotted last rep". Claude reads every note at sync.
  - Exercises can be added from the library or typed in free-form ("the hip machine by the window"). Claude matches it to the library at sync and remembers your name for it.
  - **RPE 1–10 per exercise** after its last set. 10 = failure, 1 = easier than a warm-up.
  - **Rest:** short / medium / long for the session (default medium), plus notes.
- **Swap exercise** (tap the exercise name): the plan's 2–3 `substitutes` first, then a search of the whole library, then **Add new exercise** (a name, an optional equipment photo). It changes that day's workout only. The log keeps `swappedFrom`, and a new exercise has no `exerciseId`, so the next `/sync` adds it to the library with its muscles.
- **End of workout:** "How strong did you feel today?" (1–5), an optional note, and duration (timed automatically).
- **Volume:** reps × weight per set, summed per exercise and per workout, shown live. It's also tracked per muscle group over 7 and 14 days.
- **On-phone progression engine:** rules set by Claude at sync, so suggestions work offline. Default: **double progression with RPE**. When all sets reach the top of the rep range at or below the target RPE (usually 7–9), the next session's weight goes up (+5 lb upper body, +10 lb lower body). RPE well above target keeps the weight the same. Days rated low on "how strong" are ignored when deciding progressions.
- **Deload:** Claude plans a lighter week when RPE rises, "how strong" falls, performance stalls, or Garmin recovery trends down.
- **Travel mode:** when the calendar shows travel, the plan switches to light runs (or hotel-gym or bodyweight work if you ask). Weekend sessions default to lighter.
- **Substitute exercises:** each planned exercise lists one or two swaps for when equipment is busy.
- **History:** past sessions, each exercise's sets over time, and estimated 1RM.

### 5.4 Nutrition
- **Top:** four **rings** (kcal, protein, carbs, fat) against today's target (training-day or rest-day), plus a line like "52 g protein · 610 kcal left".
- **Overview** (under the rings): 2 to 4 plain sentences on how the last few days went against target, split by training and rest days, and what to eat more or less of. Claude writes `coach/nutrition-overview.json` at each `/sync` and `/sync-food`. When it's over 2 days old or missing, the phone writes a simpler one from fully logged days, which only suggests eating less when intake was over target.
- **Suggested targets** (offline): the phone works out calories and macros from body stats, phase, training days, logged meals and the weight trend. They apply by themselves if nothing else is set. Otherwise the user is offered a change worth making, and accepts or declines it. The newer of Claude's targets and the user's choice wins. Claude can lock targets for health reasons, and the phone won't suggest any when the bio lists a condition or medication that makes a formula unsafe. GLP-1 medicines don't block suggestions. They get a lower protein target, a higher calorie floor and a short note instead.
- **Next meal:** what's left today, split over the meals the user usually eats, and updated with every log.
- **Ring updates:**

  | How a meal got its macros | When it counts | Ring style |
  |---|---|---|
  | Your library ("normal protein shake") or quick-add food + amount | Instantly | Solid |
  | Claude, at `/sync-food` or `/sync` | After that sync | Solid |
  | Your own rough estimate ("~600 kcal, 40 g protein"), optional | Instantly | Striped until Claude confirms |
  | Unrecognized free text | After `/sync-food` | Shown as "1 meal pending" |

- **Log a meal:** "Describe what you ate" (plus an "eating out" tag for lunches with coworkers). A camera button beside the description opens the phone's photo picker, which also offers the camera (up to 6 photos, shown as thumbnails, resized to 1,600 px on the long side). Logged meals show their photos as thumbnails that enlarge on tap, and **Change this meal** adds or removes them. The phone keeps a copy of each photo it has saved or shown (IndexedDB `media` store), and fetches others from the repo on demand, using the blob IDs it records at each download. Photos stay in the repo after counting. They're saved at `logs/media/` and listed in the meal's `photos`. A meal with photos still needs a description, and always goes to Claude to count, so it can look at them. The phone first checks your **library aliases**. A match counts immediately. Anything else waits for Claude.
- **Scan a nutrition label:** take a photo and enter the servings eaten. The phone reads the label itself (Tesseract, downloaded on first use, then works offline) and the user checks the numbers before saving. If it can't, Claude reads the photo at the next sync. Either way, the photo is saved in the private repo at `logs/media/`.
- **Quick add:** search your library or the reference database, pick a food, enter g, oz or a common portion ("1 large egg").
- **Portion calculator:** "50 g protein from cooked chicken breast" → about **160 g (5.6 oz)**, about 265 kcal. Works offline for any macro.
- **"Close the gap" suggestions** (offline, under Sync food): when a gap is meaningful, a card suggests amounts of several foods that fill it ("160 g chicken · 190 g lean beef · 2 scoops whey…"). They're ranked by protein per calorie, checked against the calories and fat left, limited to foods you like, and skip anything your bio excludes. Tap one to log it as planned.
- **Meal ideas** (D17-b): Claude's suggestions for hitting today's and the week's targets, including what to order when eating out. Suggestions, not a strict plan. At the bottom of Nutrition under Targets, folded to their title until tapped; the app remembers whether they were left open.
- **Day view and corrections:** tap a meal to see its items and fix them ("2 eggs, not 3"). The phone recalculates right away, and Claude learns from it at the next sync.
- **Save as favorite** with an alias.
- **Food data:** `src/data/foods.json` (about 200 USDA-based foods, macros per 100 g, cooked/raw, common portions), plus your `libraries/foods.json`, which Claude grows and which always wins over the reference data.

### 5.5 Claude inbox (the Feedback module)
- One text box and a **Submit** button that puts the message in the outbox for Claude. Optional tag: *Idea · Question · Bug · Lifestyle.*
- At sync, Claude **acknowledges each item** with a short summary of possible answers, solutions or features. Questions get answered directly. Replies appear under each item in the app.
- **Collapsed by default:** each conversation shows two lines of the first message and a **Replied** or **Waiting** marker. Claude's reply shows only after tapping **Show**.
- **Edit or delete** a message until Claude has replied. An edit is a new entry that replaces the old one.
- **Reply** to Claude's answer to make it a thread. Each reply is a new entry that names the thread's first message. The sync reads the whole thread and answers the latest message, so small decisions don't have to wait for a planning session.
- **Send to Claude now:** when a message is waiting, a button uploads anything pending and opens the Claude app with **`/inbox`**. It answers only the inbox, to save usage: no Garmin, calendar, reports, plan or target changes. What needs a full sync is answered as far as possible and marked with `nextSync` in `coach/inbox-status.json`, and the next `/sync` finishes it. The app shows "Claude will do the rest at your next full sync".
- Each item goes into `coach/backlog.md` with a status (*new → summarized → discussed → planned → done / declined*).
- `/plan-session` goes through open items **one at a time**, so nothing is forgotten.

### 5.6 Settings and export
- Setup: GitHub repo + token, units, Garmin status (last successful pull), calendar status.
- **Assistant name** (`settings.json` `assistantName`, default Claude): used wherever the app names the coach, including the inbox title. Labels that don't need a name are neutral: **Recommendations** on Today, **Meal ideas** on Nutrition. The Claude app, usage and cloud are still named as the product they are.
- **Preview with sample data** (on the setup screen, before connecting): the app opens with made-up data from `src/core/sample.ts`, a week of workouts, meals, Garmin days and Claude's replies, in separate phone storage that's deleted when the preview ends or the app restarts. A banner says "Preview only. Nothing you enter here is saved", with **Set up my token**. Uploading and syncing are off, and tapping them explains that a token is needed.
- **Export:** one tap downloads all data as a ZIP.
- **Science page:** `docs/science.md` shown in the app, with sources.

### 5.7 Help
- **Where:** More → Help. Works offline and includes a search box.
- **Acronyms and terms:** plain-language meanings for RPE, HRV, 1RM, deload, Body Battery and so on.
- **How to use the app:** short guides for each module, plus when to use each sync command.
- **Troubleshooting:** uploads stuck, token expired, missing Garmin data.
- **Tap-to-explain (Phase 8):** tapping a term like "RPE" anywhere in the app shows its meaning.
- **Content:** `docs/help.md`, shown in the app, so adding a help topic never requires a code change. **Every phase adds help for what it built** as part of being done. Questions you ask in the Claude inbox can become help topics, with personal details left out because the file is public.

### 5.8 Later modules (data captured from v1 onward)
These won't be built in v1, but v1 collects the data they need, so they start with history on day one.

**Progress module (next after v1)**
- **Weekly check-in (built):** from Thursday to the next Wednesday, once there's a full week of workouts. How the week felt, what's coming up, and up to 3 questions Claude writes in `coach/weekly-questions.json`. Saved as a check-in log with `when: "weekly"`. The sync writes `coach/weekly/<Thursday>.json` once it's answered or skipped, or the week is over; `training.mjs` reports what's due. The summary opens once as a pop-up.
- **Weekly report card (covered):** the weekly summary carries the week's numbers (workouts done vs planned, hard sets, volume, average calories and protein, weight change) with highlights such as PRs and streaks, and the page's charts show sets per muscle against target, volume, strength, weight and cardio.
- **Strength trends:** estimated 1RM and volume per lift over time.
- **Stagnation detection (built):** a lift done 3+ times in the last 4 weeks that hasn't beaten its earlier best estimated 1RM (within 6 months) is **stalled**, or **holding** in a cut, where keeping strength counts as success. **Dropping** (5% or more) is flagged in any phase. Low-rated days and deload sessions don't count. The Progress page lists general options, and `training.mjs` reports `plateaus` so Claude changes one thing for each stalled lift in the plan. Science page: "Plateaus".
- **Body composition check (built):** the weight trend since `phaseSince` against the phase: cut 0.5–1% a week lost, bulk 0.25–0.5% gained, maintain within ±0.25%. Waits until 2 weeks into a phase. Shown under Body weight, and reported to Claude as `phaseCheck` by `nutrition.mjs --full`.
- **Cardio (built):** VO2 max chart, and weekly run miles or cardio minutes, from the Garmin days the sync keeps.
- **AI insights (built):** 1–3 plain-language observations Claude writes in `coach/observations.json` at each full sync ("Upper-body pressing is up 8% in 4 weeks; legs flat, probably because Thursday leg days get skipped"), shown at the top of Progress as "What Claude noticed".

**Recovery module**
- **Recovery timer (built early):** the body map's fatigue fades with a halving time for each muscle (20–32 h to start). "Still sore" and "Feels fresh" taps (check-in logs with `when: "soreness"`) adjust a muscle's time by 10% when they disagree with the map, within 0.6–1.6 times its start, over the last 90 days. `training.mjs` reports them to Claude. Science page: "Muscle recovery map".
- Stretching and mobility routines, sleep habits, soreness tracking, deload history, and a supplement log checked against your medications.
- Until then, Claude adds recovery blocks to the schedule and recovery tips to coach notes.

**Live Ask Claude (optional)**
- A chat box calling the Claude API from your phone for instant meal parsing and questions. It's billed separately from your Claude subscription, through a Claude Console account, and capped by a spending limit you set. It doesn't need Cloudflare.

**Friends**
- Onboarding guide: done (Section 2.1). Competitions come later.

---

## 6. Science basis

See [docs/science.md](docs/science.md): the guidance Claude follows, how strong the evidence is, and checked sources. The app shows it under More → Science.

---

## 7. Development phases

Each phase ends with something usable on your iPhone, and with `docs/help.md` updated for whatever was added.

| Phase | Scope | Done when |
|---|---|---|
| **0. Finalize** ✅ | Write `CLAUDE.md`, `docs/science.md` with sources, the schemas, and the data template. | Plan approved |
| **1. Foundation** ✅ | **iPhone GitHub API test first.** Vite + TS + PWA shell (dark/blue), setup screen (repo + token, multi-user ready), IndexedDB, outbox, GitHub client, deploy workflow, `hudfit-data` from the template, cloud environment, `/sync` skeleton, branch handling, **`setup_instructions.md`**, basic **Help module**, Sync button test. | App installs on your iPhone. A test entry goes phone → repo → **cloud `/sync` started from your iPhone over cellular** → back to the phone. |
| **2. Goals, About me, Inbox** ✅ | Goals + phase, personal updates, starter questionnaire, bio screen, facts, Claude's questions, Claude inbox + backlog, `/plan-session` | You write an update and an inbox item, sync, and see your bio plus Claude's reply |
| **3. Workout notebook** ✅ | Plan view, notebook table, per-set notes, RPE, rest setting, weigh-in, end-of-workout rating, live volume, exercise library, history | A full gym session can be logged offline |
| **4. Training intelligence** ✅ | Weekly plan with run days, progression engine, volume per muscle group (7/14 days), training status, deload logic, substitutes | Next week's plan and weights come from your logs |
| **5. Nutrition** ✅ | Rings, library aliases, reference DB + builder, quick add, portion calculator, close-the-gap, meal ideas, corrections, `/sync-food` | A day of eating can be logged. Known foods update rings instantly, the rest after `/sync-food`. |
| **6. Garmin + Today** ✅ | **Garmin cloud test first.** Pull script, manual `/morning`, scheduled 9 pm run, Today screen with morning and evening cards, statuses, fallback fields | `/morning` puts your sleep and HRV on the Today screen, and the evening card appears by itself |
| **7. Calendar + schedule** ✅ | **Connector-in-cloud check first.** Calendar read, weekly schedule, travel mode, HudFit calendar writes | Workouts show up as calendar reminders, and the plan moves around travel |
| **8. Polish (v1 done)** (built, needs your test) | Streaks, export ZIP, science page, tap-to-explain help, look and feel | **v1 complete** |
| **Progress, part 1** (built, needs your test) | Weekly check-in (Thursday to Wednesday, after a full week of workouts) with Claude's questions, weekly summary pop-up, charts of volume, sets per muscle, strength and weight, every workout | A summary arrives after the first full week, with or without a check-in |
| **Progress, part 2** (built, needs your test) | Plateaus (stalled, holding in a cut, dropping), weight trend against the phase, cardio charts (VO2 max, weekly run miles or cardio minutes), What Claude noticed (`coach/observations.json`) | A stalled lift gets a change in the plan, and the weight check matches what Claude does with calories |
| **Later** | Recovery module → Live Ask Claude → competitions | — |

### Testing
- **Unit tests** (Vitest): progression engine, volume math, rings, portion calculator, gap suggestions, food matching, rolling weight average, outbox, file naming.
- **Schema validation** in every sync. A bad file blocks the commit.
- **On-iPhone checks** each phase: install, airplane-mode workout, reconnect and upload, cloud sync over cellular.

---

## 8. Risks and mitigations

| Risk | Mitigation |
|---|---|
| iOS clears the PWA's storage | Install to home screen. The outbox uploads as soon as the phone is online, so the phone is never the only copy for long. |
| Token on the phone is exposed | Fine-grained, one repo, contents only, expiring, revocable instantly |
| Another site you publish on GitHub Pages reads the app's storage (they share an address) | Only publish code you trust under the same GitHub account |
| Personal data lands in the public repo | Deploy workflow fails if data paths or secrets appear. Data only ever lives in the private repo. |
| Garmin key in the cloud is exposed | Read-only key, HudFit-only environment, limited internet access, delete it on Garmin Connect. |
| Garmin access breaks, or doesn't work from the cloud | `/garmin-test` checks it. Fallback: type the numbers in. |
| Calendar connector not available in cloud sessions | Google Calendar API script with a stored authorization |
| Pro plan usage limits (shared with all other Claude use) | Keep `/sync-food` and `/morning` small. Known foods and app suggestions need no Claude at all. |
| Cloud session can't push to `main` | Settled in Phase 1 (merge step or a sync branch). The personal computer works as a backup. |
| Meal macros inaccurate | Library, corrections and the reference DB improve over time. Claude flags low-confidence meals. |
| Weigh-ins are irregular (gym scale only) | A rolling average built for uneven gaps. Claude uses trends, never single readings. |
| Bio wrong or out of date | You read it in the app and correct it with an update. Newer updates win. Git keeps history. |
| Advice conflicts with medications | Medication check on every recommendation, science page rules, no prescription advice |
| No push notifications | Calendar events act as reminders |

---

## 9. Next steps

1. You test **Phase 8**: streaks, tap-to-explain, the data export and the new settings, plus the nutrition overview, `/inbox` (Send to Claude now), Insights on Today, meal photos, the New Claude instructions banner, the preview, the exercise swap screen, Garmin Connect files with your sets, the sleep streak rule (a sleep score of 80 or more, or over 8 hours), the science page's medication and supplement sections, the muscle recovery body map, the yesterday summary on Today, muscle labels on exercises, **Replied - Input Required** in the inbox, the **Coach inbox** and the message box on each screen, reordering exercises, **Last time** under each exercise's coach note, session names such as **HudFit: 01/15/30 - Sync**, **Same as set**, photos on inbox messages, **Rename** for logged workouts (and Claude's names for them), **How do you feel?** before the morning sync, and the **Progress** page with the weekly check-in, plateaus, the weight check against your phase, cardio charts and What Claude noticed.
2. Once that works, **version 1 is done**. Next is the **Recovery module** (Section 5.8).
