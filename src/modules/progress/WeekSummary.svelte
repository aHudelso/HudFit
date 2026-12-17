<script lang="ts">
  import Jargon from '../../app/Jargon.svelte';
  import type { WeeklySummary } from '../../core/progress.ts';

  /** The body of one of Claude's weekly summaries. Its text comes from the data repo, so it's shown as text. */
  let { summary: s }: { summary: WeeklySummary } = $props();
  const day = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const n = $derived(s.numbers ?? {});
  const facts = $derived([
    n.workouts !== undefined ? ['Workouts', n.planned ? `${n.workouts} of ${n.planned}` : String(n.workouts)] : null,
    n.hardSets !== undefined ? ['Hard sets', String(n.hardSets)] : null,
    n.volumeLb !== undefined ? ['Volume', `${Math.round(n.volumeLb).toLocaleString()} lb`] : null,
    n.avgKcal !== undefined ? ['Calories a day', Math.round(n.avgKcal).toLocaleString()] : null,
    n.avgProteinG !== undefined ? ['Protein a day', `${Math.round(n.avgProteinG)} g`] : null,
    n.weightChangeLb !== undefined ? ['Weight change', `${n.weightChangeLb > 0 ? '+' : ''}${n.weightChangeLb} lb`] : null,
  ].filter((x): x is string[] => !!x));
</script>

<p class="muted small">{day(s.from)} to {day(s.to)}{s.checkin === 'answered' ? '' : s.checkin === 'skipped' ? ' · check-in skipped' : ' · no check-in'}</p>
<p class="text"><Jargon text={s.text} /></p>
{#if facts.length}
  <dl>
    {#each facts as [k, v] (k)}<div><dt class="muted small">{k}</dt><dd>{v}</dd></div>{/each}
  </dl>
{/if}
{#if s.highlights?.length}
  <h3>Highlights</h3>
  <ul>{#each s.highlights as h, i (i)}<li><Jargon text={h} /></li>{/each}</ul>
{/if}
{#if s.nextWeek?.length}
  <h3>Next week</h3>
  <ul>{#each s.nextWeek as h, i (i)}<li><Jargon text={h} /></li>{/each}</ul>
{/if}

<style>
  .text { white-space: pre-wrap; overflow-wrap: anywhere; }
  dl { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 10px; margin: 12px 0; }
  dt, dd { margin: 0; }
  dd { font-weight: 600; }
  h3 { margin: 16px 0 6px; font-size: 17px; }
  ul { margin: 0; padding-left: 20px; display: grid; gap: 4px; }
</style>
