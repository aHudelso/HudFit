# HudFit Help

> Tap any word with a **dotted line** under it, anywhere in the app, to see what it means.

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
| **Plateau** | When a lift stops improving. HudFit flags one with no new best estimated 1RM in 4 weeks. |

### Training status (lifting)

| Status | Meaning |
|---|---|
| **Productive** | Your training is working and you're improving. |
| **Maintaining** | You're holding steady. |
| **Overreaching** | You're doing more than you're recovering from. |
| **Recovering** | You're in a lighter period so your body can catch up. |
| **Detraining** | You've trained too little recently to hold your progress. |

### Recovery and cardio

These are HudFit's own estimates from your Garmin data, so they may not match your watch.

| Recovery | Meaning |
|---|---|
| **Good** | Go ahead as planned. |
| **Fair** | Train, but ease off if it feels harder than usual. |
| **Low** | A lighter day would help. |

Recovery looks at your sleep, HRV, resting heart rate and Body Battery. It needs at least two of them.

| Cardio | Meaning |
|---|---|
| **Improving** | Your VO2 max is up by 1 or more in the last 4 weeks. |
| **Maintaining** | You're holding steady. |
| **Slipping** | Your VO2 max is down by 1 or more. |
| **Ramping up fast** | You did over 50% more cardio than usual this week. Build up gradually. |
| **Detraining** | You haven't done cardio in two weeks. |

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
| **Training readiness** | Garmin's 0–100 estimate of how ready you are for hard training. HudFit can't get it, so it estimates your recovery instead. |
| **Intensity minutes** | Minutes of moderate or vigorous activity. Vigorous minutes count double. |
| **Easy run** | A pace at which you could hold a conversation. |
| **Tempo run** | Comfortably hard: you can only speak a few words at a time. |
| **Intervals** | Short, hard efforts with easy recovery between them. |

### App and setup

| Term | Meaning |
|---|---|
| **Sync** | Claude reads your new logs, then updates your plans and messages. |
| **Upload** | Your phone sends its logs to your private storage. This is automatic when you're online, and it is not the same as a sync. |
| **Sync files** | Instructions for Claude that HudFit keeps in your private repo. When there's an update, a **New Claude instructions** banner appears at the top of the app. Tap it to install them. |
| **ZIP file** | Many files packed into one. Tap it in the iPhone's Files app to unpack it. |
| **Outbox** | Logs saved on your phone that are waiting to upload. |
| **GitHub** | The service that hosts the app and stores your data. |
| **Repo** | Repository: a project folder on GitHub. Yours is private. |
| **Token** | A password-like key that lets the app reach your data. Never share it. |
| **API** | Application Programming Interface: how two programs talk to each other. HudFit uses GitHub's to save your data, and Garmin's to read your health numbers. |
| **Garmin key** | Also called a Personal API key. It lets Claude read your Garmin data. Keep it as private as a password. |
| **Environment** | The settings for the computer Claude borrows in the cloud. Yours is called **HudFit**, and holds your Garmin key. |
| **Connector** | A link between Claude and another service. HudFit uses the Google Calendar connector. |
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
| `/morning` | After you wake up and your watch has synced to the Garmin Connect app. Brings in last night's sleep, and lightens today's workout if your recovery is low. You can also tap **Morning sync** on Today. |
| `/garmin` | Any time you want today's Garmin numbers so far: activities, steps, heart rate, stress and Body Battery. It doesn't touch last night's sleep, which is `/morning`'s job. Check that the environment says **HudFit** before sending it. |
| `/sync-food` | After logging meals the app didn't recognize. Claude counts them, refreshes the **Overview** on Nutrition, and gives you a quick nutrition note. Fast. You can also tap **Sync food** on the Nutrition tab. |
| `/inbox` | When you want answers to your inbox messages without a full sync. It uses less of your Claude usage. You can also tap **Send to Claude now** in the Coach inbox or Claude inbox. |
| `/sync` | Daily, or whenever you want everything updated. For now, it updates your bio, reads your workouts and meals, sets your nutrition targets, plans your week around your calendar, checks your Garmin data, looks at your goals, and replies to your inbox messages. |
| `/backlog` | When you want your app ideas and bug reports built. Claude lists the open ones without any personal details, ready to copy into the Claude session where HudFit is built. It doesn't change anything. |
| `/backlog-clear` | After you've pasted a `/backlog` list where HudFit is built. Claude shows which planned app requests it will remove from your backlog, and which stay (on hold or still being discussed), and waits for your OK. They stay marked planned until the change is live. |
| `/plan-session` | When you have time to talk through your ideas and plans. Claude goes through your open inbox items one at a time. |
| `/calendar` | Puts your planned week on your calendar. You can also tap **Update my calendar** in My week. |
| `/calendar-test` | If Claude can't see your calendar. It checks the connection without changing anything. |
| `/garmin-test` | If Garmin data stops coming in. It checks the connection without changing anything, including whether a strength activity's file can be downloaded. |

The **evening update** runs by itself at about 9 pm.

**Session names:** each command names its Claude session with the date and what it was, such as **HudFit: 01/15/30 - Sync** or **HudFit: 01/15/30 - Food sync**, so you can find it in your list of sessions. The date is in your timezone. If the Claude app asks whether Claude may rename the session, you can allow it. If you say no, the command still works, and the session keeps the name the Claude app gave it.

### Each part of the app
- **Banners at the top:** **A new version is ready** updates the app itself. **New Claude instructions** means HudFit has new or improved commands for Claude: tap it to install them in your private repo, before your next sync.
- **Preview:** before you connect, **Preview with sample data** on the first screen shows the whole app filled with made-up data. Nothing you enter there is saved or uploaded later, and syncing is turned off. Tap **Set up my token** to leave it.
- **Today:** from the top, today's schedule and plan, your food so far, your phase, training, cardio and recovery, **This morning**, **This evening**, **Insights** from your Garmin data, streaks, messages from Claude, and the buttons to sync or start a planning session. Tap **Today's schedule** to see **My week**, and **Recovery** to open **This morning**.
- **Yesterday:** tap **Show summary** at the bottom of Today to see everything from yesterday in one place: workouts and runs, food and targets, weight, sleep, HRV, Body Battery, steps, and the evening note.
- **Folding sections:** **This morning** starts folded to one line, such as "Recovery: Good · 7 h 30 min sleep". Tap its title to open it. **This evening** (called **Today so far** before 8 pm) and **Recommendations** (your coach's messages) can be folded the same way once they have something in them. HudFit remembers which ones you left open.
- **Workout:** see your weekly plan, log your lifting, and look back at past workouts. Tap **Training** for your training status the sets you've done for each muscle, and your cardio.
- **Nutrition:** log meals, and see your calories and macros against the day's target, with an **Overview** of the last few days under the rings. Use the arrows to see other days.
- **Goals** (under More): choose your phase, and add goals. Drag a goal by its handle to change its priority, or tap it to edit it, mark it achieved or archive it.
- **About me** (under More → Goals): tell Claude about changes in your life, answer Claude's questions, and read the bio Claude writes about you.
- **Progress** (a tab at the bottom): what Claude noticed at the last sync, your weekly check-in and summaries, charts of your training volume, sets per muscle, strength, body weight and cardio, lifts that have hit a plateau, your weight trend against your phase, and every workout you've logged. See **Progress and the weekly check-in** below.
- **More** has two sections: **Inboxes** (the Claude inbox, then the Coach inbox) and **Everything else** (Goals, Help, Setup guide, Science, Export my data and Settings).
- **Coach inbox** (under More): every conversation with Claude about your training, food, goals and life, from any screen. Replies appear after a sync, or tap **Send to Claude now** to get them sooner. You can **Edit** or **Delete** a message until Claude answers it, and tap **Reply** to answer back.
- **Claude inbox** (under More, named after your assistant): ideas, bugs and design suggestions for the HudFit app itself. Claude adds them to your backlog, to work out in a planning session.
- **Setup guide** (under More): how to set up HudFit, for you or someone new.
- **Science** (under More): the research behind Claude's advice, including supplements and how some common medications affect training and eating. Tap a number like **[3]** to open that study.
- **Export my data** (under More): save a copy of everything.
- **Settings** (under More): choose grams or ounces, your usual rest time, and the **Assistant name** the app uses for your AI coach (Claude unless you change it), test your connection, replace your token, or see when Garmin and Google Calendar last updated.

### How to log a workout
1. On **Workout**, tap **Start** next to a planned workout. Or tap **Start empty**, or **Repeat** your last workout.
2. To add something, tap **Add an exercise**. Search for it, or type your own name for it. Claude will learn your name for it at the next sync.
3. Your planned sets, or the ones from last time, are filled in with **dashed outlines**. They're only suggestions until you confirm them.
4. Tap a set, enter your reps and weight, and tap **Set done**. It turns **blue**. Tap **+** to add another set. Doing the same again? Tap **Same as set 2: 10×100** (or whichever set came before) to fill in its reps and weight, then **Set done**. Nothing is saved until you tap **Set done**.
5. Pick the exercise's **RPE** after its last set.
6. Tap **Finish**, rate how strong you felt, and tap **Save workout**.

Good to know:
- **It works with no signal,** and the workout in progress is saved if the app closes.
- **The sets to beat:** under each exercise's name and Claude's note for it, **Last time** lists the reps × weight from the last time you logged it, such as **10×100, 8×100, 8×100 at RPE 8**. Warm-ups are left out, and so is the line for an exercise you've never logged.
- **Dashed sets aren't saved.** Only blue ones are.
- **Machine taken?** Tap the exercise's name, then **Swap exercise**. The plan's suggestions are at the top. Below them, search every exercise, or tap **Add new exercise** to type a name and, if you like, take a photo of the equipment. Then log your sets as usual. A swap is for that day only: your plan stays the same, and Claude learns a new exercise's muscles at the next sync.
- **Dumbbells:** enter the weight of one dumbbell.
- **Bodyweight:** leave the weight blank. It shows as **BW**.
- **Notes:** each set has a note box. Tap an exercise's name to add a note to the whole exercise, or to remove it. An orange dot means a set has a note.
- **Warm-ups:** check the warm-up box so the set isn't counted in your volume.
- **Made a mistake?** Open the workout under **History** and tap **Correct this workout**.
- **Rename a workout:** open it under **History** and tap **Rename**, for example when you swapped or skipped exercises and the plan's name no longer fits. Leave the name blank to go back to the plan's name. If the planned name no longer fits, Claude may rename it at the next sync, shown as **Named by Claude** with what changed. A name you choose always wins. A renamed workout keeps its file for Garmin Connect.
- **Change the order:** drag an exercise by its handle (the six dots), or tap its name and use **Move up** or **Move down**. The new order is saved for that day's workout only.
- Tap an exercise's name in a past workout to see its history and estimated 1RM.
- **What it trains:** the planned workout's list, an exercise's history and its details during a workout show its region and main muscle, such as **Lower - Quads**, with the other muscles it works below. Claude fills these in for your exercise library at each sync.

### Progress and the weekly check-in
**The weekly check-in** appears on Today and Progress every Thursday, once you've logged a full week of workouts. It asks how the week felt, what's coming up (travel, a busy week, time off), and sometimes a question or two from Claude, such as "You keep swapping cable rows for dumbbell rows. Make dumbbell rows the plan?". Everything is optional. It stays until you answer it or tap **Skip this week**, or until Wednesday.

**The weekly summary:** at the next sync, Claude writes a summary of the week before the check-in: how training, food, sleep and weight went, highlights, and what changes next week. It opens once by itself, and stays on the Progress page with earlier weeks below it. If you skip the check-in, Claude still writes one from your logs.

**What Claude noticed:** at each full sync, Claude writes 1 to 3 short observations that connect things you might not see yourself, such as "Pressing is up 8% in 4 weeks, but legs are flat, probably because leg days got skipped". They're at the top of the page, with a label for what each is about.

**The charts:**
- **Training volume:** each bar is 7 days. Switch between volume, hard sets and workouts. Tap or drag across a chart to read a value.
- **Sets per muscle:** a table of the last 4 weeks. Orange is below 10 hard sets a week, green is 10 to 20, and blue is above.
- **Strength:** pick an exercise to see its estimated 1RM at each workout. **Every set of** opens its full history.
- **Body weight:** each weigh-in as a dot, with the 7-day average as a line. Judge the line, not one day.
- **Plateaus:** lifts you've done at least 3 times in the last 4 weeks that haven't beaten their best estimated 1RM from before. **Stalled** means it needs a change, and Claude picks one for your plan at the next sync (**Ways past a plateau** lists the usual options). **Holding** is shown in a cut instead, and it's a good thing: keeping your strength while eating less means you're keeping muscle. **Dropping** means 5% or more below your earlier best, in any phase, which can mean you need more rest or food. Days you rated low and lighter weeks don't count. Tap a lift to see every set.
- **Against your phase** (under Body weight): your weight trend since your phase started, compared with what the phase aims for. A cut aims to lose 0.5–1% of your body weight a week, a bulk to gain 0.25–0.5%, and maintaining to stay within 0.25% either way. It starts 2 weeks into a phase and needs at least 4 weigh-ins over 2 weeks. If it's off, Claude adjusts your calories at a sync, once it's been 2 weeks since the last change. Choose your phase on the Goals page, under More.
- **Cardio** (needs Garmin): your watch's VO2 max over time, and a bar for each week that switches between **Run miles** and **Cardio minutes** (runs, rides, swims, rows, hikes and similar). VO2 max moves slowly, so look at the shape over months.
- **Every workout:** tap one to see all its sets.

### Muscle recovery
**Training** and **Today** show a front and back body map, with each muscle colored by how recovered it is:

| Color | Meaning |
|---|---|
| **Red** | Just worked hard |
| **Orange** | Recovering |
| **Yellow** | Partly recovered |
| **Grey** | Nearly ready |
| **Green** | Ready to train again |

- It's HudFit's estimate from your last week of workouts. Each set adds to the muscles it works (half for the ones that assist), and sets closer to failure (a higher RPE) count more.
- **More work takes longer to recover from,** and each muscle has its own pace. Legs (quads, hamstrings, glutes) start a little slower, and calves, forearms and core a little faster. For example, 6 hard sets of squats take about 2½ days, and 6 sets of calf raises under 2.
- Under the map, each muscle that isn't ready says roughly when it will be.
- An exercise counts once Claude knows its muscles.

**Tell it how a muscle feels.** On **Training**, tap a muscle on the map (or choose it from the list under it), then tap **Still sore** or **Feels fresh**.
- **Right away,** the map shows what you said until you train that muscle again, for up to a day.
- **Over time,** HudFit learns how fast you recover. Still sore when the map said ready makes that muscle's timer about 10% slower. Feels fresh while the map still said recovering makes it about 10% faster. Under the buttons, it shows the muscle's current time and how many of your reports changed it.
- It changes in small steps, within limits, and only counts the last 90 days, because muscles get used to training. Claude sees your reports at each sync.
- The **Science** page explains the numbers and the research behind them, under **Muscle recovery map**.

### How your weekly plan works
Claude plans about a week of workouts when you sync, using your goals, schedule, equipment and past workouts. It keeps the plan steady and only changes it for a reason.

- **To change it,** tap **Request a change** at the bottom of Workout ("no leg day this Friday"), then sync. Or talk it through in a planning session.
- **Missed a workout?** It's marked **Missed**, and you can still start it. Claude rearranges the week at your next sync.
- **Plan ended?** Sync to get a new one.

### Your week and your calendar
**My week** shows the next 7 days: your own calendar events, plus the times Claude suggests for workouts. Blue items are HudFit's. To open it, tap **Today's schedule** on Today.

1. **Sync.** Claude reads your calendar and picks times that fit around it.
2. **Say OK.** Claude asks at the end of the sync. Or tap **Update my calendar** in My week, and send it. Nothing is added until you do.
3. Your workouts appear on your **HudFit** calendar, which reminds you 30 minutes before.

Good to know:
- **To connect Google Calendar,** follow **Part 8** of the setup instructions (`setup_instructions.md` in the HudFit repo on GitHub).
- **Moved or deleted a workout in Google Calendar?** Your change wins. Claude updates the plan at the next sync.
- **Making a commitment?** Tell Claude, such as "I'm meal-prepping Sunday at 2", and it can go on your calendar too.
- **Want a different reminder time?** Tell Claude in **About me**.
- **Privacy:** HudFit saves only the titles and times of your events, and never changes your other calendars.

### Traveling
If your calendar shows a trip, or you tell Claude about one, your plan switches to **light runs or rest** on those days. Your important workouts move to the days around it. If you'd like hotel-gym or bodyweight workouts instead, tell Claude.

### How HudFit picks your weights
- **You go up** once every set reaches the top of its rep range without feeling harder than planned: usually 5 lb for upper body and 10 lb for lower body. Reps then start again at the bottom of the range.
- **Otherwise, the weight stays the same,** and you aim for one more rep.
- **Off days don't count.** Workouts you rate 1 or 2 for strength never change your weights.
- This works with no signal. You can always enter a different weight.

It depends on your **RPE** ratings, so try to fill them in.

### Lighter weeks
Claude may plan a lighter week (a **deload**) when you show two or more signs of fatigue: effort creeping up, several low strength ratings, lifts getting weaker, or 8 weeks of steady training. If you don't want one, tell Claude.

### How to log food
There are four ways, all on **Nutrition**:

- **Describe it.** Type what you ate, such as "2 eggs and a banana", and tap **I ate this**. If the app knows every food *and* every amount, it counts right away. Otherwise the meal is **pending** until Claude counts it at the next `/sync-food`.
  - **Add photos:** tap the camera button next to **What did you eat?**. Your phone's picker opens, where you can choose photos or take a new one. You can add up to 6, and tap **×** on one to remove it. A meal with photos still needs a few words describing it. Claude counts it at the next `/sync-food`, using the photos to judge portions.
  - **See them later:** logged meals show their photos as small thumbnails. Tap one to see it full size. To add or remove photos afterwards, tap the meal, then **Change this meal**. Photos you've viewed stay on your phone, so they show offline too.
- **Scan a nutrition label.** Take a photo of the label, and enter how many servings you ate, such as 1.5. See **Scanning a label** below.
- **Quick add.** Search for foods and enter the amounts in grams, ounces or portions. It always counts right away.
- **Portions.** Choose what you need, such as 50 g of protein, and a food. The app tells you how much to eat.

Good to know:
- **Tap Plan it** for something you haven't eaten yet. It doesn't count until you tap **I ate this**.
- **Be specific to help Claude.** "Large bowl of chili, about 2 cups, with cheese" gets a better count than "chili".
- **Rough estimate:** for a pending meal, you can enter your own guess. It counts right away and shows as **dashes** on the rings, until Claude replaces it.
- **Fix a mistake:** tap the meal, then **Change this meal**. Your version always wins over Claude's.
- **Favorites:** tap a meal you eat often, and save it under a name like "usual shake". Next time, just type that name.
- Weigh **meat after cooking** unless the food's name says raw.

### Scanning a label
1. On **Nutrition**, tap **Scan a nutrition label**, then **Take or choose a photo**. Hold the label flat, in good light, and fill the photo with it.
2. Enter the **servings you ate**. Give it a name too, if you like.
3. HudFit reads the calories, protein, carbs and fat **on your phone**. **Check them against the label,** because photos can be misread, and fix any that are wrong.
4. Tap **I ate this**. It counts right away.

Good to know:
- **Can't read it?** Type the numbers yourself. Or leave any of them blank, and Claude will read your photo at the next sync.
- **Save it as a favorite,** and next time you can just type its name. It's saved as one serving, so "2 granola bars" counts double.
- **The first scan needs a connection,** to download the reader (about 7 MB). After that, it works with no signal.
- **Labels that list amounts per 100 g** can't be read automatically. Type the numbers for what you ate instead.
- **Your photo is saved only in your private repo.** HudFit removes hidden details, such as where you took it.

### Reading the rings
Each ring fills as you get closer to the day's target. Training days have more carbs than rest days. Protein stays the same.

- **Next meal** suggests what to aim for at your next meal. It splits what's left today across the meals you usually eat, and changes as you log.
- **Close the gap** appears on **Nutrition**, under **Sync food**, later in the day if you're short on protein or carbs. It suggests amounts of foods that fit the calories and fat you have left, and skips anything your bio says you avoid. **Always check suggestions yourself if you have a food allergy.**
- **Meal ideas** are Claude's suggestions, not a strict plan. They're at the bottom of **Nutrition**, under your targets, folded to their title. Tap the title to open them. HudFit remembers whether you left them open.

### The overview
Under the rings, **Overview** sums up how your last few days of eating went against your targets, and what to eat more or less of. It looks at training days and rest days separately, because their targets differ.

- **Claude writes it** at each `/sync` and `/sync-food`, and it shows when it was updated.
- **When Claude's is more than 2 days old,** HudFit writes a simpler one from your logs instead, so it's never stale. It counts only days that look fully logged, and never today, because today isn't over.

### Suggested calories and macros
HudFit works out suggested targets by itself, even with no signal. They use your height, weight, age, sex, phase and how often you train. Once you've logged about a week of full days and a few weigh-ins, they also learn from how your weight responds to what you eat.

- **If you have no targets,** HudFit uses its suggestion right away. If it's missing something, **Nutrition** asks you for it.
- **If you already have targets,** HudFit offers new ones only when something important changes, such as your phase or weight trend. Tap **Use these** or **Keep mine**.
- **Claude can change them too,** at a full `/sync`. Whichever was set last is what you'll see.
- **Training days get more carbs.** If you add a workout or skip one, the day's target changes to match.
- **They're estimates, not medical advice.** With some conditions and medications, such as kidney disease or insulin, HudFit won't suggest any, and Claude or your doctor should help instead.
- **GLP-1 medications,** such as tirzepatide or semaglutide, don't block suggestions. HudFit sets a more reachable protein target and keeps calories from going too low.

### Talking to Claude
**Message Claude from any screen.** Today, Workout, Nutrition, Goals and About me each have a box at the bottom. Claude knows which screen you wrote from, so "can I eat more on rest days?" from Nutrition needs no explanation. On Workout it's called **Request a change**, and you can pick the planned workout it's about ("move this to Saturday", "swap squats for leg press"). While you type, the tab bar at the bottom hides so the keyboard has room. Under each box it says where the message goes, and after you tap **Send**, **Sent to Coach inbox** appears at the bottom of the screen. Every conversation also appears in the **Coach inbox**, under More.

**The Claude inbox is for the app.** Ideas, bugs and design suggestions for HudFit go there, marked **Idea**, **Bug** or **Screen or design**. Claude adds them to your backlog. You talk them through in a planning session, and `/backlog` turns them into a list for building the app.

Claude answers your messages at each full `/sync`. To keep a conversation going, tap **Show**, then **Reply** under the answer. Claude reads the whole conversation at the next sync.

**Each conversation starts folded:** two lines of your message, and **Replied** (green) or **Waiting** (amber) so you can see which ones have an answer. **Replied - Input Required** (blue) means Claude asked you something: reply in that conversation, and it changes back once you have. Tap **Show** to read Claude's reply, edit, delete or reply, and **Hide** to fold it again.

**Don't want to wait?** Tap **Send to Claude now** on the Coach inbox or Claude inbox page. It uploads anything waiting, then opens the Claude app with `/inbox` ready to send. Claude answers only your messages, so it's quicker and uses less of your Claude usage than a full sync.

- Some things need a full sync, such as adding something to your bio or changing your plan, targets or calendar. Claude answers what it can and says **Claude will do the rest at your next full sync**.
- Pain or anything urgent still gets a careful answer right away.

- **Reply to decide.** If Claude suggests a change to your plan and you say yes, it makes the change then. You don't have to wait for a planning session. Calendar changes still need your OK in the Claude app.
- **Fix a typo** with **Edit**, or remove a message with **Delete**. Both go away once Claude has answered.
- **Add photos:** tap the camera next to any message box or reply, such as a machine, a meal, your form or a screenshot of the app. Up to 6 per message. Claude looks at them when it answers. Photos you've picked but not sent aren't kept if the app closes.

### Garmin: mornings and evenings
To connect Garmin, follow **Part 7** of the setup instructions (`setup_instructions.md` in the HudFit repo on GitHub).

**In the morning**
1. Open **Garmin Connect** so your watch syncs.
2. On **Today**, tap **Morning sync**. First it asks **How do you feel?**: write anything Claude should know, such as soreness or a busy day, or tap **Skip**. Then tap **Open Claude for the morning sync**. In Claude, check that the environment says **HudFit**, then send it. Your note is read in that same sync.
3. **This morning** shows your sleep, HRV, Body Battery, resting heart rate and recovery. It starts folded to one line, so tap its title to see everything. Your recovery also shows in a word at the top of Today: **Recovered**, **Ease off** or **Take it easy**. If today's workout was made lighter, the plan says why. Claude never makes it harder.

**In the evening,** at about 9 pm, **This evening** appears by itself with your steps, intensity minutes, stress and Body Battery.

**During the day,** send `/garmin` to bring in your numbers so far. They show on Today under **Today so far**, which becomes **This evening** at 8 pm.

**Insights** on Today shows your trends: steps, sleep score, sleep, HRV, resting heart rate, stress, Body Battery and intensity minutes. Each number is your daily average for the period you choose (3 days, 1 week, 2 weeks or 1 month). The arrow compares it with your normal, which is your average over the 4 weeks before that period.

- **Green** means a change in a healthy direction, such as more sleep or a lower resting heart rate. **Red** means the other way. Changes under 3% show as **Steady**.
- **No normal yet** means there isn't a week of history before the period. It fills in as Garmin data builds up.
- Steps, stress and other all-day numbers count only finished days. Sleep and HRV count last night.
- These are HudFit's own trends from your Garmin data, not Garmin's, so they may not match the Garmin Connect app. The card is hidden if there's no Garmin data.

Good to know:
- **Check-ins are optional.** Use **How do you feel?** and **How was today?** to tell Claude what the numbers can't. A long one shows its first two lines. Tap **Show more** to read it all.
- **No Garmin data?** Tap **Enter it myself** to type in your sleep and HRV.
- **Runs count by themselves.** A planned run is checked off once Garmin has a run from that day.
- **Skipped a morning?** The next sync fills it in.
- **Privacy:** HudFit doesn't save your GPS routes or the names of your activities. The one exception is below: a copy of a strength workout's file, with the GPS positions taken out.

### Your sets in Garmin Connect
Your watch times each set when you press the lap button, but it doesn't know what you lifted. HudFit can fill that in, so Garmin Connect has one complete record of the workout.

1. Start a **Strength** activity on your watch, and press the lap button at the end of each set and each rest.
2. Log the workout in HudFit as usual.
3. At your next sync (`/sync`, `/morning`, `/garmin` or the evening run), Claude downloads that day's strength activity from Garmin and puts your exercises, reps and weights into its sets, in order. It also names the activity after your workout and removes any GPS positions. Everything else stays: heart rate, calories, timing and the watch's details.
4. Open the workout under **History**. Under **Garmin Connect file**, tap **Save the file**, then **Save to Files**.
5. In Garmin Connect on the web (connect.garmin.com), delete the original activity, then choose **Import Data** and pick the file.

- It works for workouts from the last 7 days whose start time is within 3 hours of the watch's activity.
- If the watch and HudFit have different numbers of sets, the first ones are matched in order, and the page says so. Your watch's rest periods are left as they are.
- Garmin names exercises by group, such as "Bench Press" or "Row". Claude picks the group for each exercise in your library.
- If you correct the workout in HudFit, the file is made again at the next sync.
- Garmin Connect may still choose its own name for an imported activity. You can rename it there.

### Streaks
**Today** shows how many you have in a row:

| Streak | What counts |
|---|---|
| **Workouts** | Weeks (Monday to Sunday) with at least as many workouts as you said you want. It's 3 if you haven't told Claude. Runs from Garmin count, and only one workout counts per day. |
| **Protein** | Days you reach at least 90% of your protein target. |
| **Sleep** | Nights with a Garmin sleep score of 80 or more, or more than 8 hours of sleep. Hours you type in a check-in count too. |

- Today and this week don't break a streak until they're over.
- A night or two with no sleep data doesn't break it either. Nor does a day with meals Claude hasn't counted yet.
- **Rest days never break a streak.** If you're sick or hurt, rest: your health matters more than a number.
- To change how many workouts a week you're aiming for, tell Claude in **About me**, then sync.

### Saving a copy of your data
Your data is already saved in your private GitHub repo, so you don't need to do this. If you'd like your own copy:

1. Go to **More → Export my data** and tap **Get my data**.
2. Tap **Save ZIP file**, then choose **Save to Files**.

It includes your health information, so keep it somewhere private. It never includes your token.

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
| HudFit asks to connect again | Open it from your home screen, not the browser. They have separate storage. |
| My update isn't in my bio | Make sure it has uploaded, then run `/sync`. |
| `/plan-session` isn't recognized | If **New Claude instructions** shows at the top of HudFit, tap it. Then try again. |
| Some sets are missing from a workout | Only confirmed (blue) sets are saved. Open the workout under **History** and tap **Correct this workout**. |
| There's no workout plan | If **New Claude instructions** shows at the top of HudFit, tap it. Then sync. |
| My sets don't show up under **Training** | Claude needs to learn the exercise first. Sync, then look again. Sets below RPE 7 don't count. |
| A meal is stuck on "pending" | Make sure it has uploaded, then run `/sync-food`. Until Claude has counted it, the meal stays pending. |
| I don't have nutrition targets | Go to **Nutrition** and fill in what it asks for. |
| Claude counted a meal wrong | Tap the meal, then **Change this meal**. |
| `/sync-food` isn't recognized | If **New Claude instructions** shows at the top of HudFit, tap it. Then try again. |
| Sleep data is missing | Open Garmin Connect so your watch syncs, then run `/morning`. |
| Claude can't get my Garmin data | Make sure the session is using the **HudFit** environment, then send `/garmin-test`. Your key may have expired. |
| HRV is missing | Garmin needs about 3 weeks of wearing your watch to bed. Some watches don't have it. |
| The evening update didn't appear | On a computer, open **claude.ai/code/routines** and check the last run of **HudFit evening**. |
| Claude can't see my calendar | Send `/calendar-test` in a new session. If it doesn't work, reconnect Google Calendar at **claude.ai/customize/connectors**. |
| I don't get workout reminders | Check that the event is on your **HudFit** calendar, that the calendar is checked in the Google Calendar app, and that the app can send notifications. |
| My schedule is out of date | Claude reads your calendar only when you sync. |
| `/morning` isn't recognized | If **New Claude instructions** shows at the top of HudFit, tap it. Then try again in a new session. |
| My streak looks wrong | Garmin data and meal counts only update when you sync. Also check that your workouts are logged on the right day. |
| Claude's dates are a day off | Go to **Settings**. If it says Claude is using a different time zone, tap the button to fix it. |
| I lost my phone | Delete the token in your GitHub settings. Everything already uploaded is safe. |

Can't find something? Ask in the Claude inbox.
