<script lang="ts">
  import StatusChip from '../../app/StatusChip.svelte';
  import { app, claudeLink } from '../../app/state.svelte.ts';
  import { ago, daysUntil, localDate } from '../../core/dates.ts';

  interface Note { id: string; createdAt: string; kind: string; text: string; showUntil?: string }

  const today = $derived(localDate(new Date(app.now)));
  const heading = $derived(new Date(app.now).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }));
  const notes = $derived(
    Object.keys(app.files)
      .filter((p) => p.startsWith('coach/notes/'))
      .map((p) => app.json<Note>(p))
      .filter((n): n is Note => !!n?.text && (!n.showUntil || n.showUntil >= today))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 3),
  );
  const tokenDays = $derived(app.conn?.tokenExpires ? daysUntil(app.conn.tokenExpires, today) : null);
  let updating = $state(false);
  let updateError = $state('');

  async function updateKit() {
    updating = true;
    updateError = '';
    try {
      await app.updateKit();
    } catch {
      updateError = "That didn't work. Check your connection and try again.";
    }
    updating = false;
  }
</script>

<p class="muted">{heading}</p>
<StatusChip />

{#if app.problem}
  <div class="card warn">
    <p>{app.problem}</p>
    <p class="muted">Your logs are safe on this phone.</p>
    <a class="button quiet" href="#/settings">Open Settings</a>
  </div>
{/if}
{#if tokenDays !== null && tokenDays <= 14}
  <div class="card warn">
    <p>Your GitHub token {tokenDays < 0 ? 'has expired' : tokenDays === 0 ? 'expires today' : `expires in ${tokenDays} ${tokenDays === 1 ? 'day' : 'days'}`}. Make a new one, then reconnect.</p>
    <a class="button quiet" href="#/setup">Reconnect</a>
  </div>
{/if}
{#if app.kitOutdated}
  <div class="card">
    <p>HudFit has new instructions for Claude.</p>
    <button class="quiet" onclick={updateKit} disabled={updating || app.busy}>{updating ? 'Updating…' : 'Update them'}</button>
    {#if updateError}<p class="error">{updateError}</p>{/if}
  </div>
{/if}

<section class="card">
  <h2>From Claude</h2>
  {#each notes as n (n.id)}
    <div>
      <p class="note">{n.text}</p>
      <p class="muted small">{ago(n.createdAt, app.now)}</p>
    </div>
  {:else}
    <p class="muted">No messages yet. Send Claude something, then sync.</p>
  {/each}
  <a class="button quiet" href="#/inbox">Send Claude a message</a>
</section>

<section class="card">
  <h2>Sync with Claude</h2>
  <p class="muted">Opens the Claude app with the command ready. Send it there, then come back.</p>
  {#if app.pending}
    <button class="primary" onclick={() => app.sync()} disabled={app.busy}>{app.busy ? 'Uploading…' : 'Upload first'}</button>
  {:else}
    <a class="button primary" href={claudeLink('/sync')} target="_blank" rel="noopener">Sync</a>
  {/if}
</section>

<style>
  .note { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
