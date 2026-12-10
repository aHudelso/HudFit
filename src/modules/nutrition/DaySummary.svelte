<script lang="ts">
  import Rings from './Rings.svelte';
  import { leftText, nutritionDay } from './day.svelte.ts';

  let { date }: { date: string } = $props();
  const day = $derived(nutritionDay(date));
</script>

<Rings totals={day.totals} target={day.target} />
{#if day.left}
  <p><b>{leftText(day.left)}</b><br /><span class="muted small">{day.training ? 'Training day' : 'Rest day'} target</span></p>
{:else}
  <p class="muted small">Claude sets your daily targets at your next full sync.</p>
{/if}
{#if day.totals.pending}<p class="muted">{day.totals.pending} {day.totals.pending === 1 ? 'meal' : 'meals'} pending</p>{/if}
{#if day.totals.estimated.kcal}<p class="muted small">Dashes show your own estimates.</p>{/if}
