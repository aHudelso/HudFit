<script lang="ts">
  import Rings from './Rings.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { macroText } from '../../core/food.ts';
  import { leftText, nutritionDay, offeredTargets } from './day.svelte.ts';

  /** `link` points to the Nutrition screen, when this is shown somewhere else. */
  let { date, link = false }: { date: string; link?: boolean } = $props();
  const day = $derived(nutritionDay(date));
</script>

<Rings totals={day.totals} target={day.target} />
{#if day.left}
  <p><b>{leftText(day.left)}</b><br /><span class="muted small">{day.training ? 'Training day' : 'Rest day'} target{app.targetsFrom === 'suggestion' ? ' (suggested)' : ''}</span></p>
{:else if link && 'missing' in app.suggestion}
  <p class="muted small">Tap to get suggested targets.</p>
{/if}
{#if day.next}
  <p><span class="muted small">Next meal, about</span><br /><b>{macroText(day.next.macros)}</b><br /><span class="muted small">{day.next.mealsLeft > 1 ? `With ${day.next.mealsLeft} meals to go today` : 'Your last meal of the day'}{day.totals.pending ? '. Pending meals aren\'t counted yet.' : ''}</span></p>
{/if}
{#if link && offeredTargets()}<p class="new">New suggested targets are ready ›</p>{/if}
{#if day.totals.pending}<p class="muted">{day.totals.pending} {day.totals.pending === 1 ? 'meal' : 'meals'} pending</p>{/if}
{#if day.totals.estimated.kcal}<p class="muted small">Dashes show your own estimates.</p>{/if}

<style>
  .new { color: var(--accent); }
</style>
