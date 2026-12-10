<script lang="ts">
  import Jargon from '../../app/Jargon.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { ago } from '../../core/dates.ts';
  import { freshOverview, overviewText, type Overview } from '../../core/overview.ts';

  /** How the last few days went. Claude's words when they're recent, otherwise the phone's own summary. */
  const claude = $derived(freshOverview(app.json<Overview>('coach/nutrition-overview.json'), app.now));
  const own = $derived(claude ? null : overviewText(app.habits.days, app.targets, app.today));
</script>

{#if claude || own}
  <section class="card">
    <h2>Overview</h2>
    <p class="text"><Jargon text={claude?.text ?? own ?? ''} /></p>
    <p class="muted small">{claude ? `From Claude · updated ${ago(claude.updatedAt, app.now)}` : 'Summary from your logs. Claude writes a fuller one at each sync.'}</p>
  </section>
{/if}

<style>
  .text { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
