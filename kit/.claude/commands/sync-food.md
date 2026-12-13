---
description: Count the meals logged since last time, refresh the nutrition overview, and give a quick note
---

Run a HudFit food sync. Follow `CLAUDE.md` throughout.

**Keep it fast.** The user runs this several times a day. Read only the files named here. Don't look at workouts, goals or the inbox.

## 1. Get the latest

```
git fetch origin main && git checkout main && git pull --ff-only origin main
```

If `main` can't be checked out, work from `origin/main` on the branch you have. Then run:

```
node .hudfit/nutrition.mjs
```

Its report has everything that's new:

| In the report | What it is |
|---|---|
| `mealsToCount` | Meals that need you to work out their macros |
| `corrections` | Meals where the user fixed the foods or amounts |
| `newFavorites` | Meals the user wants to keep under a name |
| `libraryIds` | Foods already in the user's library |
| `target`, `eaten`, `left` | Today's target, what's been eaten, and what's left. `target` is null if neither you nor the user has set one yet. The app may show its own suggestion meanwhile. |

If there are no meals, corrections or favorites, say so and give today's totals. If `coach/nutrition-overview.json` was updated today, stop there. Otherwise write it (step 4), then save (step 6), and skip the rest.

## 2. Count the meals

For each meal in `mealsToCount`, write `processed/meals/YYYY-MM/<logId>.json`, using the meal's `date` for the folder.

1. **Split it into foods.** One item per food, with the amount in `g`, `oz`, `ml` or a `portion`. Include what's easily missed: cooking oil, dressing, sauces and drinks.
2. **Find the macros,** in this order:
   - The user's library and built-in foods: `node .hudfit/nutrition.mjs --find "chicken breast"`. Set the item's `food` to what you used.
   - The restaurant's or brand's published numbers, if you know them or can look them up. Search only for the food, never anything about the user.
   - Your own estimate.
3. **Show how sure you are.** Set each item's `confidence`. When the amount isn't given, use a normal portion and mark it `medium` or `low`. For restaurant meals, lean slightly high.
4. **`total`** is the sum of the items. Calories should roughly equal 4 × protein + 4 × carbs + 9 × fat.
5. **`note`** (optional): what you assumed, in one short sentence, such as "Assumed 6 oz of chicken". The user sees it.

**A scanned label:** if a meal has `label`, the user photographed the food's nutrition label. Open each path in `photos` and read the amounts for one serving, then multiply by `label.servings`, which is how many servings they ate. Use one item, with an amount of that many `portion`s named `serving`, and `high` confidence if you could read it clearly. If you can't read it, use `description` and your best guess, mark it `low`, and say so in `note`.

**Meal photos:** if a meal has `photos` but no `label`, they're pictures of the meal itself. Open each one and use it with `description` to tell what's there and how much: plate size, portions, sauces and drinks. The description comes first if they disagree. Photos make a count more reliable, so you can raise `confidence` when they show the amounts clearly.

If the user gave an estimate (`userEstimate`), use it as a hint, but itemize the meal yourself. If a photo comes with the message, use that too. If you can't tell what something was, make your best guess and mark it `low`. The user can correct it in the app.

## 3. Update the library

The library is `libraries/foods.json`. The app uses it to count meals instantly, so it should hold what this user eats often.

- **Favorites:** add each of `newFavorites`, with the given `id`, the alias as its `name`, and the given `macros` `per` 1 `portion` named `serving`. List the foods in `ingredients`. If its macros are null, count the meal first.
- **Repeats:** if the user logs something by the same name again ("my usual oatmeal"), add it, with their wording as an alias.
- **Corrections:** if the user keeps fixing the same thing, update the library to match. Their amounts are right.

Don't add one-off meals, and don't give two foods the same name or alias.

## 4. Write the overview

The app shows this under the rings on the Nutrition screen. Run `node .hudfit/nutrition.mjs --full` (after counting the meals), and write `coach/nutrition-overview.json`, replacing what's there:

```json
{ "schemaVersion": 1, "updatedAt": "<now, with UTC offset>", "text": "..." }
```

`text` is **2 to 4 plain sentences** addressed to the user: no lists, Markdown or emoji, because the app shows no formatting.

1. **How the last few days went.** Use `last14Days`, leaving out today because it isn't over. Compare calories and macros with `currentTargets`, using `trainingDay` targets for days with `training: true` and `restDay` for the rest. Mention one or two real numbers, such as the average gap or how many days hit protein.
2. **What to eat more or less of, and when.** Training days and rest days have different targets, so say if one kind keeps coming in over or under, and what to change ("add carbs around workouts", "go lighter on fats on rest days"). Name foods only from their library or meal ideas, and never anything excluded, allergic or disliked in `diet` in `profile/facts.json`.
3. **Anything else worth knowing** from the weight trend (`weight`) or the phase, if there's room.

- If fewer than 2 recent days are fully logged (`average.fullyLoggedDays`), don't judge their eating. Encourage logging full days instead.
- If `currentTargets` is null, describe their eating without comparing it to a target.
- Encourage, and never scold. Suggest eating less only when they were over target. If intake looks very low, follow the safety rules in `CLAUDE.md` instead.
- The rings already show what's left today, so don't repeat it.

## 5. Leave a note

Add one coach note at `coach/notes/YYYY-MM/<new id>.json`, with `kind: "nutrition"` and today as `showUntil`. Use the totals from the report you just ran.

One or two sentences: what's left today, and one practical idea that fits it. Be encouraging, and never scold. Respect the `diet` section of `profile/facts.json`: never suggest anything excluded, allergic or disliked. Skip the idea if it's late or the day is done.

If today's intake looks very low, follow the safety rules in `CLAUDE.md` instead of praising it.

## 6. Save

1. In `sync-state.json`, set `runs.sync-food` to `{ "lastRunAt": "<now, with UTC offset>", "ok": true }`. Keep everything else.
2. Run `node .hudfit/nutrition.mjs --handled`.
3. Run `node .hudfit/validate.mjs` and fix any errors.
4. Commit and push to `main`, as described in `CLAUDE.md`.
5. Reply in a few lines: each meal's calories and protein, what's left today, anything you weren't sure of, and whether the push to `main` worked.
