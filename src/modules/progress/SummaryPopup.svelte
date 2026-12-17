<script lang="ts">
  import Jargon from '../../app/Jargon.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { summaries } from '../../core/progress.ts';
  import WeekSummary from './WeekSummary.svelte';

  /** Opens once when Claude writes a new weekly summary, with a way to the Progress page. */
  const SEEN = 'hudfit-weekly-seen';
  const latest = $derived(summaries(weeklyFiles()).at(0));
  function weeklyFiles() {
    return Object.fromEntries(Object.keys(app.files).filter((p) => p.startsWith('coach/weekly/')).map((p) => [p, app.json(p)]));
  }
  let sheet = $state<HTMLDialogElement>();
  let seen = $state(localStorage.getItem(SEEN) ?? '');
  $effect(() => {
    if (latest && latest.week > seen && sheet && !sheet.open) sheet.showModal();
  });
  function done() {
    if (latest) localStorage.setItem(SEEN, (seen = latest.week));
  }
</script>

<dialog bind:this={sheet} aria-labelledby="week-title" onclose={done}>
  {#if latest}
    <div class="body">
      <p class="muted small">Your week</p>
      <h2 id="week-title"><Jargon text={latest.headline} /></h2>
      <WeekSummary summary={latest} />
    </div>
    <div class="buttons">
      <a class="button primary" href="#/progress" onclick={() => sheet?.close()}>See your progress</a>
      <button class="quiet" onclick={() => sheet?.close()}>Close</button>
    </div>
  {/if}
</dialog>

<style>
  dialog { width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: calc(env(safe-area-inset-top) + 16px) 16px calc(env(safe-area-inset-bottom) + 12px); border: 0; background: var(--bg); color: var(--ink); display: none; }
  dialog[open] { display: grid; grid-template-rows: minmax(0, 1fr) auto; gap: 12px; }
  .body { overflow-y: auto; max-width: 600px; width: 100%; margin: 0 auto; }
  h2 { margin-top: 0; }
  .buttons { display: grid; gap: 8px; width: 100%; max-width: 600px; margin: 0 auto; }
</style>
