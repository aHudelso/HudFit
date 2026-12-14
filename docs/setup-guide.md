# Set up HudFit

HudFit keeps your workouts, meals and goals in **your own private storage** on GitHub, a free website for storing files. An AI assistant reads them and coaches you.

**You'll need** about 20 minutes, an iPhone, and an AI assistant (step 6 says which ones work). Do this on your iPhone if you can.

**Want to look around first?** On HudFit's first screen, tap **Preview with sample data**. Every screen fills with made-up workouts, meals and messages from Claude. Nothing you enter in the preview is saved, and uploading and syncing are turned off. Tap **Set up my token** at the top when you're ready.

## 1. Put HudFit on your home screen

Skip this if you already opened HudFit from your home screen.

1. Open HudFit in your browser.
2. Use the browser's **Share** or menu button and choose **Add to Home Screen**, then **Add**. In Safari on iPhone, for example, **Share** is the square with an arrow pointing up.
3. Open HudFit from your home screen, and come back to this guide. From now on, always open it there.

## 2. Make a GitHub account

[Sign up for GitHub](https://github.com/signup). The free plan is all you need. If you already have an account, sign in.

## 3. Make your private storage

On GitHub, this is called a **repo** (short for repository).

1. Open [this new repo page](https://github.com/new?name=hudfit-data&visibility=private). The name and privacy should be filled in.
2. Check that it's named **hudfit-data** and set to **Private**. Leave everything else alone.
3. Tap **Create repository**. It's fine that it's empty, because HudFit adds what it needs.

## 4. Make your token

A **token** is a password that lets HudFit into that one repo and nothing else.

1. Open [this new token page](https://github.com/settings/personal-access-tokens/new?name=HudFit+phone&expires_in=365&contents=write). The name and permission should be filled in.
2. **Expiration:** it should be about a year away. Write down the date. Don't choose "no expiration", because GitHub may not let you finish.
3. **Repository access:** choose **Only select repositories**, then pick **hudfit-data**.
4. **Permissions:** check that **Contents** says **Read and write**. If it's missing, add it.
5. Tap **Generate token**, then **copy it**. GitHub shows it only once.

**Never share your token,** not even with your AI assistant. If you lose it, just make another.

## 5. Connect HudFit

1. Go back to HudFit's first screen.
2. **Private data repo:** type your GitHub username, a slash, then hudfit-data. For example, `username/hudfit-data`.
3. **Token:** paste it. Add the expiration date too, so HudFit can remind you.
4. Tap **Connect**. You should get four check marks, then the **Today** screen.

For the rest of this guide, go to **More → Setup guide**.

## 6. Link your AI assistant

Your assistant will read what you log, **including any health information**, so choose one you trust.

### Claude (recommended)

HudFit is made for Claude. You need a paid Claude plan that includes **Claude Code**, such as Pro or Max.

1. Install the **Claude** app and sign in.
2. Open [Claude's GitHub page](https://github.com/apps/claude/installations/new). If it says Claude is already installed, choose **Configure**.
3. Choose **Only select repositories**, pick **hudfit-data**, then tap **Install** or **Save**.
4. In the Claude app, go to **Code**. Check that **hudfit-data** is there when you choose a repository. If it asks you to connect GitHub, follow its steps.

### Another assistant

**This hasn't been tested, so expect some rough edges.** Your assistant has to be able to open a private GitHub repo, run commands and save changes to it. ChatGPT's Codex, Google's Jules and GitHub Copilot are made for that kind of work.

1. Follow its instructions for connecting GitHub, and give it access to **hudfit-data** only.
2. To sync, start a task on **hudfit-data** and send: `Read CLAUDE.md and follow it. Then run the sync in .claude/commands/sync.md.`
3. If it makes a **pull request** (a change waiting for your approval), open it on GitHub and tap **Merge**. Otherwise HudFit won't see the results.

HudFit's **Sync** buttons only open Claude, so start each sync from your assistant's own app. Garmin and calendar features may not work.

## 7. Do your first sync

1. In HudFit, go to **Goals** and add a goal or two.
2. Tap **About me** and answer the questions. The more your assistant knows, the better its plans will be.
3. On **Today**, wait for **Up to date**, then tap **Sync**. Send the message that's filled in. If you use another assistant, follow step 6 instead.
4. When it's done, go back to HudFit. Your first plan should be there.

If your assistant asks for permission to push to **main**, say yes. That's how results reach your phone.

## 8. Add more later (optional)

- **Garmin watch:** adds your sleep, recovery and runs. See [Part 7 of the full instructions](../setup_instructions.md#part-7-connect-garmin).
- **Google Calendar:** plans workouts around your schedule. See [Part 8 of the full instructions](../setup_instructions.md#part-8-connect-google-calendar).
