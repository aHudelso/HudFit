<script lang="ts">
  import kitVersion from 'virtual:kit-version';
  import Term from '../../app/Term.svelte';
  import StatusChip from '../../app/StatusChip.svelte';
  import { app, explain, isInstalled, phoneTimeZone, type Settings } from '../../app/state.svelte.ts';
  import { ago } from '../../core/dates.ts';

  let message = $state('');
  let working = $state(false);

  async function refreshKit() {
    working = true;
    message = '';
    try {
      await app.updateKit();
      message = `The connection works, and ${app.assistant} has the latest instructions.`;
    } catch (e) {
      message = explain(e);
    }
    working = false;
  }
  let saveError = $state('');
  async function set(change: Partial<Settings>) {
    saveError = '';
    try {
      await app.updateSettings(change);
    } catch {
      saveError = "That couldn't be saved. Please try again.";
    }
  }
  let name = $state(app.settings?.assistantName ?? '');
  const nameChanged = $derived(name.trim() !== (app.settings?.assistantName ?? ''));
  async function saveName(e: SubmitEvent) {
    e.preventDefault();
    await set({ assistantName: name.trim() || undefined });
  }
  const timeZone = $derived(app.json<Settings>('settings.json')?.timezone);
  const place = (zone: string) => zone.replaceAll('_', ' ');

  async function forget() {
    const warning = app.pending ? `\n\n${app.pending} item(s) haven't uploaded. They'll stay on this phone until you reconnect.` : '';
    if (!confirm(`Forget the token on this phone? You'll need one to reconnect.${warning}`)) return;
    await app.forgetToken();
    location.hash = '#/setup';
  }
</script>

<section class="card">
  <h2>Preferences</h2>
  <div class="pref">
    <span id="unit">Weigh food in</span>
    <div class="pick" role="group" aria-labelledby="unit">
      {#each [['g', 'Grams'], ['oz', 'Ounces']] as const as [id, label] (id)}<button class:on={app.foodUnit === id} aria-pressed={app.foodUnit === id} onclick={() => set({ foodUnit: id })}>{label}</button>{/each}
    </div>
  </div>
  <div class="pref">
    <span id="rest">Usual rest between sets</span>
    <div class="pick" role="group" aria-labelledby="rest">
      {#each [['short', 'Short'], ['medium', 'Medium'], ['long', 'Long']] as const as [id, label] (id)}<button class:on={app.defaultRest === id} aria-pressed={app.defaultRest === id} onclick={() => set({ defaultRest: id })}>{label}</button>{/each}
    </div>
  </div>
  <form class="pref" onsubmit={saveName}>
    <label for="assistant-name">Assistant name</label>
    <div class="name">
      <input id="assistant-name" bind:value={name} maxlength="30" placeholder="Claude" autocomplete="off" />
      <button class="quiet" disabled={!nameChanged}>Save</button>
    </div>
    <p class="muted small">What HudFit calls your AI coach. Leave it empty for Claude.</p>
  </form>
  {#if timeZone && timeZone !== phoneTimeZone()}
    <div class="pref">
      <p>{app.assistant} is using <b>{place(timeZone)}</b> time, but this phone is on <b>{place(phoneTimeZone())}</b> time.</p>
      <button class="quiet" onclick={() => set({ timezone: phoneTimeZone() })}>Use {place(phoneTimeZone())}</button>
    </div>
  {/if}
  {#if saveError}<p class="error" role="alert">{saveError}</p>{/if}
</section>

<section class="card">
  <h2>Connection</h2>
  <dl>
    <dt>Data <Term term="Repo" text="repo" /></dt><dd>{app.repoName}</dd>
    <dt><Term term="Token" /></dt><dd>{app.preview ? 'None. This is a preview.' : 'Saved on this phone'}{app.conn?.tokenExpires ? `, expires ${app.conn.tokenExpires}` : ''}</dd>
  </dl>
  <StatusChip />
  {#if app.problem}<p class="error">{app.problem}</p>{/if}
  <button class="quiet" onclick={refreshKit} disabled={working || app.busy}>{working ? 'Testing…' : 'Test connection'}</button>
  {#if message}<p role="status">{message}</p>{/if}
  <a class="button quiet" href="#/setup">Use a new token</a>
  <button class="danger" onclick={forget}>Forget token</button>
</section>

<section class="card">
  <h2>Garmin</h2>
  <dl>
    <dt>Last update</dt><dd>{app.garminStatus?.lastOkDate ?? 'Not set up yet'}</dd>
    <dt>Days saved</dt><dd>{app.garmin.length}</dd>
  </dl>
  {#if app.garminStatus?.error}<p class="error">{app.garminStatus.error}</p>{/if}
  <p class="muted small">Your Garmin key is kept in Claude's cloud, not in this app. Help has the setup steps.</p>
</section>

<section class="card">
  <h2>Google Calendar</h2>
  <dl>
    <dt>Last read</dt><dd>{app.calendarStatus?.lastOkAt ? ago(app.calendarStatus.lastOkAt, app.now) : 'Not set up yet'}</dd>
  </dl>
  {#if app.calendarStatus?.error}<p class="error">{app.calendarStatus.error}</p>{/if}
  <p class="muted small">{app.assistant} reads your calendar when you sync. You connect it in the Claude app, not in this one. Help has the setup steps.</p>
</section>

<section class="card">
  <h2>About</h2>
  <dl>
    <dt>Version</dt><dd>{new Date(__BUILD_TIME__).toLocaleString()}</dd>
    <dt><Term term="Sync files" /></dt><dd>{kitVersion}{app.kitOutdated ? ' (update available)' : ''}</dd>
    <dt>Installed</dt><dd>{isInstalled ? 'Yes' : 'No, running in a browser'}</dd>
  </dl>
</section>

<style>
  .pref { display: grid; gap: 8px; }
  .name { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
  .pref p { margin: 0; }
  .pick { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 8px; }
  .pick button { padding: 0 4px; background: var(--bg); color: var(--muted); }
  .pick button.on { background: var(--accent-soft); color: var(--ink); }
  dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px 16px; margin: 0; }
  dt { color: var(--muted); }
  dd { margin: 0; overflow-wrap: anywhere; }
</style>
