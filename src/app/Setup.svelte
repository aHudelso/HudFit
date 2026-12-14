<script lang="ts">
  import { daysUntil } from '../core/dates.ts';
  import { parseRepo } from '../core/github.ts';
  import type { SetupStep } from '../core/sync.ts';
  import { app, explain, isInstalled, isIPhone } from './state.svelte.ts';

  let repo = $state(app.repoName);
  let token = $state('');
  let expires = $state('');
  let error = $state('');
  let working = $state(false);
  let finished = $state(false);
  let done = $state<SetupStep[]>([]);
  let skipInstall = $state(false);

  const needsInstall = $derived(isIPhone && !isInstalled && !skipInstall);
  const steps: [SetupStep, string][] = [
    ['token', 'GitHub accepts your token'],
    ['private', 'Your repo is private'],
    ['write', 'HudFit can save to it'],
    ['read', 'HudFit can read it back'],
  ];

  /** Opens the app with made-up data, so it can be explored before setup. */
  async function preview() {
    error = '';
    try {
      await app.startPreview();
      location.hash = '#/today';
    } catch {
      error = "The preview couldn't open. Please try again.";
    }
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    error = '';
    done = [];
    const parsed = parseRepo(repo);
    const t = token.trim();
    if (!parsed) return void (error = 'Enter your repo as username/hudfit-data, or paste its GitHub link.');
    if (!t) return void (error = 'Paste your token.');
    if (expires && daysUntil(expires) < 0) return void (error = "That token expiration date has already passed.");
    const target = `${parsed.owner}/${parsed.repo}`;
    if (app.repoName && app.repoName !== target && app.pending && !confirm(`You have ${app.pending} item(s) that haven't uploaded. They'll go to ${target} instead. Continue?`)) return;
    working = true;
    try {
      await app.connect({ ...parsed, token: t, tokenExpires: expires || null }, (s) => done.push(s));
      token = '';
      finished = true;
      location.hash = '#/today';
    } catch (err) {
      error = explain(err);
    } finally {
      working = false;
    }
  }
</script>

{#if needsInstall}
  <div class="card">
    <h2>First, add HudFit to your home screen</h2>
    <ol>
      <li>Open this page in your browser, then use its <b>Share</b> or menu button and choose <b>Add to Home Screen</b>. In Safari on iPhone, for example, Share is the square with an arrow pointing up.</li>
      <li>Open <b>HudFit</b> from your home screen and connect there.</li>
    </ol>
    <p class="muted">The home screen app has its own storage, so connecting here in the browser wouldn't carry over.</p>
    {#if !app.connected}<a class="button" href="#/guide">New here? See the setup guide</a>{/if}
    <button class="quiet" onclick={() => (skipInstall = true)}>Connect in this browser anyway</button>
  </div>
{:else}
  <form class="card" onsubmit={submit}>
    <div>
      <h2>Connect your data</h2>
      <p class="muted">Your logs go only to your own private GitHub repo.</p>
    </div>
    {#if !app.connected}<a class="button" href="#/guide">New here? See the setup guide</a>{/if}
    <label>
      Private data repo
      <input id="repo" bind:value={repo} placeholder="username/hudfit-data" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" />
    </label>
    <label>
      Token
      <input id="token" type="password" bind:value={token} placeholder="Starts with github_pat_" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" />
    </label>
    <label>
      Token expiration date <span class="muted">(optional, so HudFit can remind you)</span>
      <input id="expires" type="date" bind:value={expires} />
    </label>
    <button class="primary" disabled={working || finished}>{working ? 'Connecting…' : 'Connect'}</button>

    {#if working || done.length}
      <ul class="checks" aria-live="polite">
        {#each steps as [id, label] (id)}
          <li class:ok={done.includes(id)}>{done.includes(id) ? '✓' : '○'} {label}</li>
        {/each}
      </ul>
    {/if}
    {#if error}<p class="error" role="alert">{error}</p>{/if}
  </form>
  {#if !app.connected}
    <button class="link center" onclick={preview} disabled={working}>Preview with sample data</button>
    <a class="center" href="#/help">What is this? Open Help</a>
  {/if}
{/if}

<style>
  .checks { list-style: none; padding: 0; display: grid; gap: 8px; color: var(--muted); }
  .checks .ok { color: var(--good); }
  .center { text-align: center; padding: 12px; }
  .link { background: none; color: var(--accent); font-weight: 400; min-height: 44px; }
</style>
