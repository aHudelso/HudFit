<script lang="ts">
  import { app, claudeLink } from '../../app/state.svelte.ts';

  /** Offers a food sync when there are meals for Claude to count. */
  const waiting = $derived(app.meals.filter((m) => m.from === 'pending' || m.from === 'estimate').length);
</script>

{#if waiting}
  <section class="card">
    <h2>{waiting} {waiting === 1 ? 'meal' : 'meals'} for {app.assistant} to count</h2>
    {#if app.kitOutdated}
      <p class="muted">First, tap <b>New Claude instructions</b> at the top of the screen.</p>
      <a class="button quiet" href="#/today">Go to Today</a>
    {:else if app.pending}
      <button class="primary" onclick={() => app.sync()} disabled={app.busy}>{app.busy ? 'Uploading…' : 'Upload first'}</button>
    {:else}
      <p class="muted">Opens the Claude app with the command ready. Send it there, then come back.</p>
      <a class="button primary" href={claudeLink('/sync-food')} target="_blank" rel="noopener">Sync food</a>
    {/if}
  </section>
{/if}
