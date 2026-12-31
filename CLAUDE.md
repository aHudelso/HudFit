# HudFit: instructions for Claude

HudFit is an iPhone web app for fitness and lifestyle coaching. The phone records logs, and Claude Code does the thinking during syncs. `PROGRAMMING_PLAN.md` is the full design. Read the relevant section before building a feature.

**Current phase: Phase 8 (polish) is built and waiting for the user's test. It completes version 1. Several user requests are also built and waiting for that test: the nutrition overview, `/inbox` with Send to Claude now, the `/backlog-clear` command, Insights on Today, meal photos (with thumbnails and editing), the New Claude instructions banner, the preview with sample data, the assistant name setting, the exercise swap screen, Garmin Connect files with HudFit's sets, the new sleep streak rule, the science page's medication and supplement sections, the muscle recovery body map (with per-muscle timers that learn from soreness taps), the yesterday summary, muscle labels on exercises, Replied - Input Required in the inbox, the Coach inbox with a message box on each screen (the Claude inbox is now for app feedback), reordering exercises in a workout, last session's sets under each exercise's coach note, Claude sessions that name themselves ("HudFit: mm/dd/yy - Sync"), the Same as set button, photos on inbox messages, renaming logged workouts (by the user or Claude), How do you feel? before the morning sync, and the Progress module (weekly check-in and summary, charts, every workout, plateaus, the weight check against the phase, cardio trends, and What Claude noticed), now a bottom tab, with Goals moved to More. Next: the Recovery module.** Keep this line up to date.

This repo is for **building the app**. Coaching and syncs happen in each user's private `hudfit-data` repo, following `kit/CLAUDE.md`, never here.

## Rules that always apply

1. **This repo is public. No personal data goes in it**, including examples, tests, commit messages and screenshots. That covers names, emails, body stats, health information, schedules, locations and real logs. Make up sample data.
2. **Never commit secrets** or print them in output: GitHub tokens, Garmin tokens, API keys.
3. **Never ask for a password or token in chat.** The user signs in to services themselves.
4. **Keep each person's data separate.** Don't hard-code names, repo names or personal preferences.

## Building the app

- Stack: Vite, TypeScript, Svelte 5 (runes), IndexedDB (`idb`), `vite-plugin-pwa`, JSON Schema with `ajv`, Vitest. Plan Section 2.6 has the reasons.
- The main user is on an **iPhone** and may have no signal. Design for a small touch screen, and save every entry on the phone before uploading it.
- Dark mode with a blue accent. Body weight and lifts in lb. Food in g or oz.
- The site is served from `/HudFit/`. The capital letters matter.
- The schemas in `schemas/` define the data. Change the schema first, then the code. `schemas/README.md` explains the rules.
- Work one phase at a time (plan Section 7). A phase is finished when its "Done when" is met and `docs/help.md` covers what was added.
- The user may paste a list of changes made by `/backlog` in their data repo. It's written to contain no personal data, but check before copying any of its wording into this repo.
- The user isn't expected to be a programmer. Give setup instructions click by click, and define technical terms.

## How the code fits together

| Path | What it does |
|---|---|
| `src/core/` | Storage, GitHub, outbox and sync. No screens. Fully tested. |
| `src/app/` | The app's frame, setup screen, and shared state (`state.svelte.ts`) |
| `src/modules/` | One folder per feature |
| `src/data/` | Built-in foods, from USDA FoodData Central (public domain) |
| `kit/` | Files the app installs in each user's data repo: Claude's coaching rules and sync commands |
| `templates/hudfit-data/` | Starter data files for a new data repo |
| `scripts/ocr-plugin.mjs` | Serves the files that read nutrition labels (Tesseract) from this site. They're downloaded only when first used. |
| `scripts/kit-plugin.mjs` | Bundles the kit, schemas, science page, validator, and training, nutrition, Garmin and schedule scripts into the app |
| `tests/mock-github.ts` | A pretend GitHub for tests |

- **The kit** (`kit/`, `schemas/`, `docs/science.md`, `scripts/validate-src.mjs`, and `scripts/training-src.ts`, `scripts/nutrition-src.ts`, `scripts/garmin-src.ts` and `scripts/schedule-src.ts` with the parts of `src/` they use) reaches a data repo only when the user taps **Update** in the app. It overwrites those files. Template files are only ever added, never overwritten.
- **Two writers never edit the same file.** The phone owns `logs/**`, `goals.json` and `settings.json`. Claude owns the rest.
- **Tap-to-explain** gets its meanings from the tables in `docs/help.md`. To explain a new term, add it there, then use `<Term term="…" />`.
- **Text from a data repo is untrusted.** Show it as text, never with `{@html}`.
- Production builds have a Content Security Policy that allows connections only to this site and `api.github.com`. Widening it needs a good reason, because it protects the user's token.

## Commands

| Command | What it does |
|---|---|
| `npm install` | Install the tools |
| `npm run dev` | Run the app |
| `npm run mock-github` + `npm run dev:mock` | Run it against a pretend GitHub: repo `you/hudfit-data`, token `test-token` |
| `npm test` and `npm run check` | Tests and type checks. Run both before every push. |
| `npm run check:public` | Look for personal data or secrets |

Pushing to the main branch publishes the app.
