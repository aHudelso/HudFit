# HudFit

HudFit is a lifestyle and fitness web app for iPhone, with Claude as the coach behind it. You log workouts and meals on your phone, even offline. Claude reads those logs during a sync and writes back your plans, targets and replies.

> **Status: version 1.** Plan your week around your calendar, see your Garmin sleep and recovery, log meals and workouts, get weekly workout plans and nutrition targets, set goals, tell Claude about yourself, and hold planning sessions.

## How it works

1. **Phone:** the app saves your logs, then uploads them to your own private GitHub repo.
2. **Claude:** during a sync, Claude Code reads the new logs and writes plans back to that repo.
3. **Phone:** the app downloads the plans the next time you open it.

There is no server to run. This public repo holds only the app's code. **Personal data never goes here:** each person's data stays in their own private `hudfit-data` repo.

## What's in this repo

| Path | What it is |
|---|---|
| [docs/setup-guide.md](docs/setup-guide.md) | **Start here:** a short setup guide for new users (also in the app) |
| [setup_instructions.md](setup_instructions.md) | The full setup, including publishing your own copy, Garmin and Google Calendar |
| [PROGRAMMING_PLAN.md](PROGRAMMING_PLAN.md) | The full design and the development phases |
| [CLAUDE.md](CLAUDE.md) | The rules Claude follows when building the app |
| [kit/](kit/) | The coaching rules and sync commands that HudFit adds to your private repo |
| [src/](src/) | The app's code |
| [docs/help.md](docs/help.md) | Help: acronyms, how-tos and troubleshooting |
| [docs/science.md](docs/science.md) | The research behind the recommendations |
| [schemas/](schemas/) | The format of every data file |
| [templates/hudfit-data/](templates/hudfit-data/) | Starter files for a private data repo |

HudFit gives general fitness guidance, not medical advice.
