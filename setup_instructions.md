# Setting up HudFit

This takes about 30 minutes. Part 1 is on your computer, and the rest is easiest **on your iPhone**.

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
| You lost your phone | GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → **HudFit phone** → Delete. |

**Garmin and Google Calendar** are set up later, in Phases 6 and 7.
