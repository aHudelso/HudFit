# HudFit Help

> HudFit is still being built, so anything marked **coming soon** isn't available yet.

## Acronyms and terms

### Lifting

| Term | Meaning |
|---|---|
| **Rep** | Repetition. One complete movement of an exercise. |
| **Set** | A group of reps done without stopping. "3 × 10" means 3 sets of 10 reps. |
| **RPE** | Rate of Perceived Exertion: how hard an exercise felt, 1–10. 10 = you couldn't do another rep, 9 = one left, 8 = two left. 1 = easier than a warm-up. |
| **RIR** | Reps in Reserve: how many more reps you could have done. RPE 8 is about 2 RIR. |
| **Volume** | Total weight moved: reps × weight, added up over every set. |
| **Hard set** | A set that is challenging enough to count toward muscle growth, roughly RPE 7 or higher. |
| **1RM** | One-Rep Max: the most you could lift once. HudFit estimates it from your normal sets. |
| **PR** | Personal Record: your best result so far. |
| **DB / BB** | Dumbbell / barbell. |
| **Compound lift** | Works several joints and muscles at once, like a squat or bench press. |
| **Isolation lift** | Targets mainly one muscle, like a bicep curl. |
| **Hypertrophy** | Muscle growth. |
| **Double progression** | Add reps until you reach the top of the range on every set, then add weight and start again at the bottom of the range. |
| **Deload** | A planned lighter week that lets your body recover. |

### Training status (lifting)

| Status | Meaning |
|---|---|
| **Productive** | Your training is working and you're improving. |
| **Maintaining** | You're holding steady. |
| **Overreaching** | You're doing more than you're recovering from. |
| **Recovering** | You're in a lighter period so your body can catch up. |
| **Detraining** | You've trained too little recently to hold your progress. |

Garmin's cardio status is separate and uses Garmin's own labels.

### Nutrition

| Term | Meaning |
|---|---|
| **kcal** | Kilocalorie. The same thing as a "calorie" on a food label. |
| **Macros** | Macronutrients: protein, carbohydrates and fat. |
| **P / C / F** | Protein / carbs / fat, in grams. Protein and carbs have about 4 kcal per gram, and fat about 9. |
| **Cutting** | Eating below maintenance to lose fat. |
| **Maintaining** | Eating about what you burn, to stay the same weight. |
| **Bulking** | Eating above maintenance to gain muscle. |
| **Maintenance** | The calories that keep your weight steady. |
| **USDA** | U.S. Department of Agriculture, the source of HudFit's built-in food data. |

### Garmin and recovery

| Term | Meaning |
|---|---|
| **HRV** | Heart Rate Variability: the small differences in time between heartbeats. Compare it with your own normal. A drop can mean stress, illness or poor recovery. |
| **RHR** | Resting Heart Rate, in beats per minute. A sudden rise can mean you're tired or getting sick. |
| **VO2 max** | The most oxygen your body can use during hard exercise. Higher means better cardio fitness. Your watch estimates it. |
| **Body Battery** | Garmin's 0–100 estimate of your energy. |
| **Sleep score** | Garmin's 0–100 rating of last night's sleep. |
| **Stress** | Garmin's 0–100 estimate, based on your heart's signals. It can't tell mental stress from physical stress. |
| **Training readiness** | Garmin's 0–100 estimate of how ready you are for hard training. |
| **Intensity minutes** | Minutes of moderate or vigorous activity. Vigorous minutes count double. |
| **Easy run** | A pace at which you could hold a conversation. |
| **Tempo run** | Comfortably hard: you can only speak a few words at a time. |
| **Intervals** | Short, hard efforts with easy recovery between them. |

### App and setup

| Term | Meaning |
|---|---|
| **Sync** | Claude reads your new logs, then updates your plans and messages. |
| **Upload** | Your phone sends its logs to your private storage. This is automatic when you're online, and it is not the same as a sync. |
| **Sync files** | Instructions for Claude that HudFit keeps in your private repo. The app tells you when there's an update. |
| **Outbox** | Logs saved on your phone that are waiting to upload. |
| **GitHub** | The service that hosts the app and stores your data. |
| **Repo** | Repository: a project folder on GitHub. Yours is private. |
| **Token** | A password-like key that lets the app reach your data. Never share it. |
| **API** | Application Programming Interface: how two programs talk to each other. HudFit uses GitHub's to save your data. |
| **PWA** | Progressive Web App: a website that installs on your home screen and works offline. |

## How to use HudFit

### The basic idea
1. **Log** on your phone. It works without a signal.
2. Your logs **upload** by themselves when you're online.
3. **Sync** with Claude to turn the logs into plans, meal macros and replies.

### Which sync do I use?
On **Today**, tap **Sync**. The Claude app opens with the command ready, so just send it. Or open the Claude app yourself, go to **Code**, choose your **hudfit-data** repo, and type a command:

| Command | When |
|---|---|
| `/morning` | **Coming soon.** After you wake up and your watch has synced to the Garmin Connect app. Brings in last night's sleep and adjusts today's workout if needed. |
| `/sync-food` | **Coming soon.** After logging meals the app didn't recognize. Fast. |
| `/sync` | Daily, or whenever you want everything updated. For now, it updates your bio, looks at your goals, and replies to your inbox messages. |
| `/plan-session` | When you have time to talk through your ideas and plans. Claude goes through your open inbox items one at a time. |

**Coming soon:** the evening Garmin update, which runs by itself at 9:00 pm.

### Each part of the app
- **Today:** your phase, messages and questions from Claude, and the buttons to sync or start a planning session. *Coming soon: your plan, food summary and recovery data.*
- **Workout** *(coming soon)*: tap a set to confirm or change it, **[+]** to add one, and the note icon to add a comment. Give each exercise an RPE, then rate how strong you felt at the end.
- **Nutrition** *(coming soon)*: describe what you ate. Foods the app knows count right away. Others show as "pending" until the next `/sync-food`.
- **Goals:** choose your phase, and add goals. Drag a goal by its handle to change its priority, or tap it to edit it, mark it achieved or archive it.
- **About me** (under Goals): tell Claude about changes in your life, answer Claude's questions, and read the bio Claude writes about you.
- **Claude inbox** (under More): send Claude ideas, questions or bugs. Replies appear after a sync.
- **Settings** (under More): test your connection, or replace your token.

### How your bio works
1. Save an update in **About me**, or answer the questionnaire.
2. It waits under **Added to your bio at the next sync**.
3. At the next `/sync`, Claude rewrites your bio to include it.

You can't edit the bio directly. If something's wrong or out of date, save a correction as an update. **Newer updates win.**

### Choosing a phase
Pick **Cutting** to lose fat, **Bulking** to build muscle, or **Maintaining** to stay about the same. If you don't choose one, Claude will suggest one. Claude never changes your phase or goals for you.

## Troubleshooting

| Problem | Try this |
|---|---|
| "Items waiting to upload" won't clear | Check your connection, then tap the status. |
| Claude synced, but nothing changed in the app | Tap the status to download again. If that doesn't help, ask that Claude session whether it pushed to `main`. |
| The app says the token is invalid or expired | Make a new token in GitHub, then go to **Settings → Use a new token**. |
| HudFit asks to connect again | Open it from your home screen, not Safari. They have separate storage. |
| My update isn't in my bio | Make sure it has uploaded, then run `/sync`. |
| `/plan-session` isn't recognized | On **Today**, tap **Update them** if HudFit has new instructions for Claude. Then try again. |
| A meal is stuck on "pending" | Make sure it has uploaded, then run `/sync-food`. |
| Sleep data is missing | Open Garmin Connect so your watch syncs, then run `/morning`. |
| I lost my phone | Delete the token in your GitHub settings. Everything already uploaded is safe. |

Can't find something? Ask in the Claude inbox.
