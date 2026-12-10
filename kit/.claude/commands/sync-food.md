---
description: Count the meals logged since last time, and give a quick nutrition note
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

If there are no meals, corrections or favorites, say so, give today's totals, and stop.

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

If the user gave an estimate (`userEstimate`), use it as a hint, but itemize the meal yourself. If a photo comes with the message, use that too. If you can't tell what something was, make your best guess and mark it `low`. The user can correct it in the app.

## 3. Update the library

The library is `libraries/foods.json`. The app uses it to count meals instantly, so it should hold what this user eats often.

- **Favorites:** add each of `newFavorites`, with the given `id`, the alias as its `name`, and the given `macros` `per` 1 `portion` named `serving`. List the foods in `ingredients`. If its macros are null, count the meal first.
- **Repeats:** if the user logs something by the same name again ("my usual oatmeal"), add it, with their wording as an alias.
- **Corrections:** if the user keeps fixing the same thing, update the library to match. Their amounts are right.

Don't add one-off meals, and don't give two foods the same name or alias.

## 4. Leave a note

Add one coach note at `coach/notes/YYYY-MM/<new id>.json`, with `kind: "nutrition"` and today as `showUntil`. Run the report again for updated totals.

One or two sentences: what's left today, and one practical idea that fits it. Be encouraging, and never scold. Respect the `diet` section of `profile/facts.json`: never suggest anything excluded, allergic or disliked. Skip the idea if it's late or the day is done.

If today's intake looks very low, follow the safety rules in `CLAUDE.md` instead of praising it.

## 5. Save

1. In `sync-state.json`, set `runs.sync-food` to `{ "lastRunAt": "<now, with UTC offset>", "ok": true }`. Keep everything else.
2. Run `node .hudfit/nutrition.mjs --handled`.
3. Run `node .hudfit/validate.mjs` and fix any errors.
4. Commit and push to `main`, as described in `CLAUDE.md`.
5. Reply in a few lines: each meal's calories and protein, what's left today, anything you weren't sure of, and whether the push to `main` worked.
