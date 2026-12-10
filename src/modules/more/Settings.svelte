<script lang="ts">
  import kitVersion from 'virtual:kit-version';
  import StatusChip from '../../app/StatusChip.svelte';
  import { app, explain, isInstalled } from '../../app/state.svelte.ts';
  import { ago } from '../../core/dates.ts';

  let message = $state('');
  let working = $state(false);

  async function refreshKit() {
    working = true;
    message = '';
    try {
      await app.updateKit();
      message = 'The connection works, and Claude has the latest instructions.';
    } catch (e) {
      message = explain(e);
    }
    working = false;
  }
  async function forget() {
    const warning = app.pending ? `\n\n${app.pending} item(s) haven't uploaded. They'll stay on this phone until you reconnect.` : '';
    if (!confirm(`Forget the token on this phone? You'll need one to reconnect.${warning}`)) return;
    await app.forgetToken();
    location.hash = '#/setup';
  }
</script>

<section class="card">
  <h2>Connection</h2>
  <dl>
    <dt>Data repo</dt><dd>{app.repoName}</dd>
    <dt>Token</dt><dd>Saved on this phone{app.conn?.tokenExpires ? `, expires ${app.conn.tokenExpires}` : ''}</dd>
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
  <p class="muted small">Claude reads your calendar when you sync. You connect it in Claude, not in this app. Help has the setup steps.</p>
</section>

<section class="card">
  <h2>About</h2>
  <dl>
    <dt>Version</dt><dd>{new Date(__BUILD_TIME__).toLocaleString()}</dd>
    <dt>Sync files</dt><dd>{kitVersion}{app.kitOutdated ? ' (update available)' : ''}</dd>
    <dt>Installed</dt><dd>{isInstalled ? 'Yes' : 'No, running in a browser'}</dd>
  </dl>
</section>

<style>
  dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px 16px; margin: 0; }
  dt { color: var(--muted); }
  dd { margin: 0; overflow-wrap: anywhere; }
</style>
