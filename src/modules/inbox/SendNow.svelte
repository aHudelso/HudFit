<script lang="ts">
  import { app, claudeLink } from '../../app/state.svelte.ts';
  import { waiting, type Thread } from '../../core/inbox.ts';

  /** Asks Claude to answer waiting messages now with /inbox, instead of at the next full sync. */
  let { threads }: { threads: Thread[] } = $props();
  const unanswered = $derived(threads.filter(waiting).length);
</script>

{#if unanswered}
  <section class="card">
    <h2>Send to {app.assistant} now</h2>
    <p class="muted">{app.assistant} answers {unanswered === 1 ? 'your message' : `your ${unanswered} messages`} without a full sync, which uses less of your Claude usage.</p>
    {#if app.kitOutdated}
      <p class="muted">First, tap <b>New Claude instructions</b> at the top of the screen.</p>
      <a class="button quiet" href="#/today">Go to Today</a>
    {:else if app.pending}
      <button class="primary" onclick={() => app.sync()} disabled={app.busy}>{app.busy ? 'Uploading…' : 'Upload first'}</button>
    {:else}
      <p class="muted small">Opens the Claude app with the command ready. Send it there, then come back.</p>
      <a class="button primary" href={claudeLink('/inbox')} target="_blank" rel="noopener">Send to {app.assistant} now</a>
    {/if}
  </section>
{/if}
