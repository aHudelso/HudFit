# Setting up HudFit

This takes about 30 minutes, plus 20 more if you have a Garmin watch (Part 7), and 15 for Google Calendar (Part 8). Parts 1, 7 and 8 need a computer, and the rest is easiest **on your iPhone**.

You'll end up with two GitHub repos (a repo is a project folder on GitHub):

| Repo | Who can see it | What it holds |
|---|---|---|
| **HudFit** (you have this) | Everyone | The app's code |
| **hudfit-data** (you'll make this) | Only you | Your workouts, meals and health information |

**About the GitHub REST API:** there's nothing to install or turn on. It's how the app talks to GitHub, and GitHub already runs it. All you need is a **token**: a long password that lets the app into `hudfit-data` and nothing else. You'll make it in Part 3.

GitHub and Claude sometimes move buttons. If something isn't where these steps say, ask Claude.

---

## Part 1: Publish the app (computer)

### 1a. Let GitHub build the site
1. Go to your **HudFit** repo on GitHub and open **Settings** (the tab along the top of the repo).
2. Click **Pages** in the left menu.
3. Under **Build and deployment**, change **Source** to **GitHub Actions**.

Do this before 1b. Your old site stays up until the new one is published.

### 1b. Upload the code

> **Don't drag files onto the website this time.** The folder now contains thousands of downloaded tool files that don't belong on GitHub. Git skips them, but the website doesn't.

The easiest way is to **give Claude your repo's link and ask it to push**. To do it yourself:

1. **Find your private email address.** On GitHub, click your picture → **Settings** → **Emails**. Turn on **Keep my email addresses private**, then copy the address ending in `@users.noreply.github.com`. Using it keeps your real email out of the public repo.
2. Open **PowerShell** and run these one at a time, replacing `USERNAME` and `PRIVATE_EMAIL`. They assume your repo's main branch is called `main`.

   ```powershell
   cd C:\HudFit\HudFit
   ```
   ```powershell
   git init -b main
   ```
   ```powershell
   git config user.email "PRIVATE_EMAIL"
   ```
   ```powershell
   git remote add origin https://github.com/USERNAME/HudFit.git
   ```
   ```powershell
   git fetch origin
   ```
   ```powershell
   git reset origin/main
   ```
   ```powershell
   git add -A
   ```
   ```powershell
   node scripts/check-public.mjs
   ```

   The last one checks for personal data. **If it doesn't say OK, stop and ask Claude.**

   ```powershell
   git commit -m "Build Phase 1"
   ```
   ```powershell
   git push -u origin main
   ```

   A browser window may open so you can sign in to GitHub.

### 1c. Check that it worked
1. In your HudFit repo, open the **Actions** tab. Wait a few minutes for a green check mark.
2. Open `https://USERNAME.github.io/HudFit/`, with the capital H and F. You should see **Connect your data**.

If you get a red X, click it and send Claude what it says.

---

## Part 2: Make your private data repo

1. On GitHub, tap **+** → **New repository**.
2. **Repository name:** `hudfit-data`
3. **Choose Private.** This is the important part.
4. Leave everything else alone, and don't add any files. HudFit does that.
5. Tap **Create repository**.

---

## Part 3: Make your token (iPhone)

Do this on your phone, so you can paste the token straight into the app.

1. In Safari, sign in to GitHub and open **github.com/settings/personal-access-tokens/new**
2. **Token name:** `HudFit phone`
3. **Expiration:** choose a date up to a year away, and remember it. HudFit can remind you.
4. **Repository access:** choose **Only select repositories**, then pick **hudfit-data**.
5. **Permissions:** add **Contents** and set it to **Read and write**. (GitHub adds *Metadata: Read-only* by itself.)
6. Tap **Generate token**, and **copy it**. GitHub shows it only once.

**Keep it private.** Don't send it to anyone, including Claude, and don't save it in a file. If you lose it, just make a new one.

---

## Part 4: Install the app (iPhone)

1. In **Safari**, open `https://USERNAME.github.io/HudFit/`
2. Tap the **Share** button (a square with an arrow pointing up), then **Add to Home Screen** → **Add**.
3. **Open HudFit from your home screen.** Always use this icon: it has separate storage from Safari.
4. Fill in:
   - **Private data repo:** `USERNAME/hudfit-data`
   - **Token:** paste it
   - **Token expiration date:** the date you picked
5. Tap **Connect**.

Four check marks appear, and then the Today screen. **That was the iPhone test:** your phone saved files to GitHub and read them back.

---

## Part 5: Connect Claude

1. In Safari, open **github.com/apps/claude/installations/new** and sign in. (If it says Claude is already installed, choose **Configure**.)
2. Choose **Only select repositories**, pick **hudfit-data**, and tap **Install** or **Save**.
3. Open the **Claude** app, go to **Code**, and check that **hudfit-data** appears when you choose a repository. If it asks you to connect GitHub, follow the steps.

You don't need to add HudFit. Syncs use only your private repo, so your data can't end up in the public one.

---

## Part 6: Try it out

Turn **Wi-Fi off** for this, so you know it works at the gym.

1. **Offline:** turn on Airplane Mode and open HudFit. Go to **More → Claude inbox** and submit a question, such as "What's a good warm-up?" It should say **waiting to upload**.
2. **Upload:** turn Airplane Mode off and go back to HudFit. Within a few seconds it should say **Up to date**. If it doesn't, tap the status.
3. **Sync:** on **Today**, tap **Sync**. The Claude app should open with **hudfit-data** chosen and `/sync` typed. Send it, and wait for Claude's report.
   - If the link doesn't work, open Claude → **Code** → **hudfit-data**, and send `/sync`.
   - If Claude asks for permission to push to `main`, say yes. Your phone only reads `main`.
4. **Reply:** go back to HudFit. Claude's reply should be under your question in the inbox.

### Then tell Claude
- Did all four steps work?
- Did the **Sync** button open the Claude app, or a web page? Was the repo and command filled in?

---

## Part 7: Connect Garmin

This lets Claude read your sleep, HRV, stress, steps and runs. It takes about 20 minutes. **Use a computer for 7c to 7e**, because Claude's settings are easier to reach there.

Claude can only read your Garmin data. It can't change anything.

### 7a. Get your watch ready
1. **Wear your watch to bed.** HRV status takes about 3 weeks of nights before it shows up.
2. On your iPhone, check that the **Garmin Connect** app shows last night's sleep. If it doesn't, finish setting up your watch there first.
3. So that your watch can sync by itself, open the iPhone's **Settings → General → Background App Refresh** and turn on **Connect** (that's Garmin Connect). In **Settings → Privacy & Security → Bluetooth**, make sure **Connect** is on.

Your watch sends data to your phone, and your phone sends it to Garmin. If something is missing, opening Garmin Connect usually fixes it.

### 7b. Get your Garmin key
Skip this if you already have one saved.

1. Sign in at **connect.garmin.com**, then open **connect.garmin.com/app/settings/personalApiToken**
2. Create a **Personal API key**, and choose how long it lasts. **90 or 180 days** is a good balance between safety and convenience. Garmin emails you about a week before it expires.
3. **Copy it into a password manager.** Garmin shows it only once.

**Treat it like a password.** Anyone who has it can see your health data and where you run. Don't paste it into a chat with Claude, or into HudFit. If it ever leaks, delete it on that same Garmin page, and it stops working.

### 7c. Make a HudFit environment (computer)
An **environment** is the set of rules for the computer that Claude borrows in the cloud. Yours will be allowed to reach Garmin and not much else.

1. Go to **claude.ai/code**. Under the message box, click the **first button in the row**. It probably says **Default**.
2. Click **New environment**, and name it `HudFit`.
3. Click **Network access** and choose **Limited**.
   - In **Allowed domains**, enter `personal.connectapi.garmin.com`
   - Uncheck **Allow package managers**. HudFit doesn't need them.
4. Click **Add environment**.

### 7d. Add your key, hidden (computer)
This keeps the key where even Claude can't see it. It's the safest way, but it may not work with Garmin. The next step will tell you.

1. Click that same button under the message box. Point at **HudFit** and click the **settings icon** on its right.
2. Click **Network secrets**, then **Add secret**.
3. Fill in:
   - **Secret type:** leave it on **Bearer**
   - **Allowed websites:** `personal.connectapi.garmin.com`
   - **Custom headers:** leave the name as `Authorization`. **Change the prefix from `Bearer` to `ApiKey`.** Paste your key as the value.
4. Click **Add**.

### 7e. Test it
1. Make sure HudFit has Claude's latest instructions: open the app, and if **Today** shows **Update them**, tap it.
2. Start a **new** session in Claude → **Code**, with your **private data repo** and the **HudFit** environment chosen.
3. Send `/garmin-test`

| Claude says | Do this |
|---|---|
| **It works** | Go to 7f. |
| **It doesn't work with a hidden key** | Delete the network secret (7d). Then click **Environment variables** in the same window, and add this line with your own key: `GARMIN_API_KEY=your-key`. Click **Save changes**, start a **new** session, and test again. |
| **Garmin didn't accept the key** | Copy it again. Check for missing characters or extra spaces. |
| **It can't reach Garmin** | Check the spelling in **Allowed domains** (7c), and that the session is using **HudFit**. |

With the second option, Claude's sessions in that environment *could* read the key, so keep the environment to yourself and use it only for HudFit.

### 7f. Try the morning sync (iPhone)
1. Open **Garmin Connect** and check that last night's sleep is there.
2. In HudFit, tap **Morning sync** on **Today**. It's there until 2 pm. (Later in the day, start a session yourself and send `/morning`.)
3. **Before you send it,** check that the environment says **HudFit**. Otherwise Claude can't reach Garmin.
4. When Claude finishes, go back to HudFit. **This morning** should show your sleep and HRV.

### 7g. Turn on the evening update (computer)
1. Go to **claude.ai/code/routines** and click **New task** or **New**. If you see **Local** and **Cloud**, choose **Cloud**.
2. Fill in:
   - **Name:** `HudFit evening`
   - **Instructions:** `Run the HudFit evening update. Follow the steps in .claude/commands/evening.md, and push the result to the main branch.`
   - **Trigger:** **Schedule**, daily, at **9:05 PM**
   - **Repository:** your private data repo
   - **Cloud environment:** **HudFit**. (If you don't see this or the repository, look under **Advanced settings**.)
   - **Connectors** (under **Advanced settings**): remove them all. It doesn't need any.
3. Click **Create**.
4. Click **Run now** to test it. After a minute or two, HudFit should show **This evening** on Today.

It uses a little of your Claude plan each night. To pause it, use the switch on its page.

### When your key expires
1. Delete the old key on Garmin's page, and make a new one (7b).
2. Replace it in the **HudFit** environment, the same way you added it.

---

## Part 8: Connect Google Calendar

This lets Claude plan workouts around your life, and put them on your calendar so your phone reminds you. It takes about 15 minutes.

**What Claude can do:** read your calendars, so it knows when you're busy. It adds events only to a separate calendar called **HudFit**, and only after you say OK. Your private repo keeps just the titles and times of your next 14 days.

### 8a. Make a HudFit calendar (computer)
1. Go to **calendar.google.com**.
2. On the left, next to **Other calendars**, click **+**, then **Create new calendar**.
3. Name it exactly `HudFit`, and click **Create calendar**.

You can hide or delete this calendar any time without touching your others.

### 8b. Connect it to Claude (computer)
1. Go to **claude.ai/customize/connectors**.
2. Find **Google Calendar** (click **+** if it isn't listed), and click **Connect** or **Add**.
3. Sign in with the Google account that has your calendar, and approve. **Use your personal account, not a work one.**
4. Click **Google Calendar** in your list of connectors and find its **permissions**. Set:
   - **Reading** (list, get and search events): **Always allow**
   - **Changing** (create, update and delete events): **Needs approval**. Claude will check with you before each change. Once you trust it, you can switch create and update to **Always allow**.
   - **Responding to invitations** (`respond_to_event`): **Blocked**. HudFit never needs it.

### 8c. Test it
1. Make sure HudFit has Claude's latest instructions: open the app, and if **Today** shows **Update them**, tap it.
2. Start a **new** session in Claude → **Code**, with your **private data repo** and the **HudFit** environment chosen.
3. Send `/calendar-test`

| Claude says | Do this |
|---|---|
| **It can read your calendar, and can add events** | Go to 8d. |
| **There's no Google Calendar connector** | Check 8b, and that Google Calendar is turned on in that session's list of connectors. Then try a **new** session. |
| **There's no HudFit calendar** | Check its name (8a). It has to be in the same Google account. |
| **It can read, but can't add events** | Check that **create** isn't set to **Blocked** (8b). If it isn't, tell the Claude session where HudFit is built. |

### 8d. Get reminders on your iPhone
1. Install the **Google Calendar** app and sign in with the same account.
2. Tap **☰** and make sure **HudFit** is checked.
3. In the iPhone's **Settings → Notifications → Google Calendar**, turn on **Allow Notifications**.

Prefer Apple's Calendar app? Add your Google account in the iPhone's Settings. If HudFit doesn't show up there, open **calendar.google.com/calendar/syncselect** and check it.

### 8e. Try it out
1. Tell HudFit your schedule, if you haven't: **Goals → About me**. Include your work or school hours, and the best days and times to work out. Claude can't see calendars in other accounts, such as Outlook at work.
2. On **Today**, tap **Sync** and send it.
3. At the end, Claude lists workout times and asks whether to update your calendar. Say **yes**, or ask for changes.
4. Check your HudFit calendar. Workouts should be there, with a reminder 30 minutes before.

Or say nothing, and decide later: in HudFit, go to **Today → My week** and tap **Update my calendar**.

---

## If something goes wrong

| What you see | What to do |
|---|---|
| **GitHub didn't accept the token** | Copy it again, or make a new one (Part 3). |
| **GitHub can't find that repo** | Check the spelling, and that the token has access to **hudfit-data** (Part 3, step 4). |
| **The token can see your repo but can't save to it** | Set **Contents** to **Read and write** (Part 3, step 5). |
| **That repo is public** | On GitHub: hudfit-data → Settings → Danger Zone → Change visibility → Private. |
| The site shows "404" | Check the capitals in `/HudFit/`, and that the Actions tab has a green check. |
| HudFit asks to connect again | Open it from the home screen icon, not Safari. |
| `/sync` isn't recognized | Send: *Follow the steps in .claude/commands/sync.md* |
| Claude synced, but nothing shows in HudFit | Ask that Claude session: *Did you push to main?* |
| Claude says it can't get Garmin data | Check that the session is using the **HudFit** environment, then send `/garmin-test` (Part 7). |
| There's no evening update | Open **claude.ai/code/routines**, click **HudFit evening**, and look at its last run. |
| Claude can't see your calendar | Reconnect it at **claude.ai/customize/connectors**, then send `/calendar-test` in a new session (Part 8). |
| You lost your phone | GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → **HudFit phone** → Delete. |
