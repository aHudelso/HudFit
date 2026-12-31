# Data schemas

Each schema defines the format of one kind of file in a user's private `hudfit-data` repo. They use [JSON Schema](https://json-schema.org/) draft 2020-12. Every schema includes a made-up example, and `catalog.json` is the table below in a form programs can read.

| File in `hudfit-data` | Schema | Writer |
|---|---|---|
| `settings.json` | [settings.schema.json](settings.schema.json) | Phone |
| `goals.json` | [goals.schema.json](goals.schema.json) | Phone |
| `logs/workouts/**/*.json` | [log-workout.schema.json](log-workout.schema.json) | Phone |
| `logs/meals/**/*.json` | [log-meal.schema.json](log-meal.schema.json) | Phone |
| `logs/weighins/**/*.json` | [log-weighin.schema.json](log-weighin.schema.json) | Phone |
| `logs/checkins/**/*.json` | [log-checkin.schema.json](log-checkin.schema.json) | Phone |
| `logs/updates/**/*.json` | [log-update.schema.json](log-update.schema.json) | Phone |
| `logs/inbox/**/*.json` | [log-inbox.schema.json](log-inbox.schema.json) | Phone |
| `logs/favorites/**/*.json` | [log-favorite.schema.json](log-favorite.schema.json) | Phone |
| `profile/facts.json` | [profile-facts.schema.json](profile-facts.schema.json) | Claude |
| `profile/questions.json` | [profile-questions.schema.json](profile-questions.schema.json) | Claude |
| `coach/training-status.json` | [training-status.schema.json](training-status.schema.json) | Claude |
| `coach/goal-progress.json` | [goal-progress.schema.json](goal-progress.schema.json) | Claude |
| `coach/streaks.json` | [streaks.schema.json](streaks.schema.json) | Claude |
| `coach/notes/**/*.json` | [coach-note.schema.json](coach-note.schema.json) | Claude |
| `coach/inbox-status.json` | [inbox-status.schema.json](inbox-status.schema.json) | Claude |
| `coach/nutrition-overview.json` | [nutrition-overview.schema.json](nutrition-overview.schema.json) | Claude |
| `coach/weekly-questions.json` | [weekly-questions.schema.json](weekly-questions.schema.json) | Claude |
| `coach/weekly/*.json` | [weekly-summary.schema.json](weekly-summary.schema.json) | Claude |
| `coach/observations.json` | [observations.schema.json](observations.schema.json) | Claude |
| `coach/workout-titles.json` | [workout-titles.schema.json](workout-titles.schema.json) | Claude |
| `plans/workout-plan.json` | [workout-plan.schema.json](workout-plan.schema.json) | Claude |
| `plans/nutrition-targets.json` | [nutrition-targets.schema.json](nutrition-targets.schema.json) | Claude |
| `plans/meal-ideas.json` | [meal-ideas.schema.json](meal-ideas.schema.json) | Claude |
| `plans/schedule.json` | [schedule.schema.json](schedule.schema.json) | Claude |
| `libraries/exercises.json` | [exercises.schema.json](exercises.schema.json) | Claude |
| `libraries/foods.json` | [foods.schema.json](foods.schema.json) | Claude |
| `processed/meals/**/*.json` | [processed-meal.schema.json](processed-meal.schema.json) | Claude |
| `processed/workouts/**/*.json` | [processed-workout.schema.json](processed-workout.schema.json) | Claude |
| `external/garmin/*.json` | [garmin-day.schema.json](garmin-day.schema.json) | Claude |
| `external/garmin-files.json` | [garmin-files.schema.json](garmin-files.schema.json) | Claude (`.hudfit/garmin.mjs`) |
| `external/calendar/next-14-days.json` | [calendar.schema.json](calendar.schema.json) | Claude |
| `sync-state.json` | [sync-state.schema.json](sync-state.schema.json) | Claude |

`common.schema.json` holds shared definitions. Markdown files, photos and the activity files in `external/garmin-files/` have no schema.

## Rules

- **Logs are never edited.** Each entry is a new file at `logs/<kind>/YYYY-MM/<id>.json`, where the month comes from `date`.
- **To correct a log**, add a new entry of the same kind whose `replaces` is the old entry's ID. Add `"deleted": true` to remove it.
- **Photos** are JPEGs at `logs/media/YYYY-MM/<id>.jpg`. The log they belong to lists them in `photos`.
- **Inbox conversations:** the user's reply to Claude is a new inbox entry whose `replyTo` is the first message's ID.
- **Plain text** goes in every field the app shows (replies, notes, the nutrition overview): no Markdown, because the app shows no formatting there.
- **IDs are ULIDs**, so the phone can create them offline. Library items use readable IDs like `incline-db-press`.
- **`date` is the user's local date.** Day totals use it. Timestamps include a UTC offset.
- **Weights are stored in lb** (`weightLb`), whatever the display setting.
- **Unknown values are left out**, not set to 0.
- **Unknown fields are rejected**, which catches misspellings.
- **Breaking changes** raise `schemaVersion` and need a plan for old files.

## Which macros count for a meal

1. The user's latest correction
2. `processed/meals/<log id>.json`
3. The log's `items`
4. The log's `estimate` (shown striped)
5. Otherwise the meal is pending

Only meals with `status: "eaten"` count toward the day.
