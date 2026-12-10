<script lang="ts">
  import { app } from '../../app/state.svelte.ts';
  import { macroText, makeItem, units, type Food, type MealItem } from '../../core/food.ts';
  import { num } from '../../core/workout.ts';

  let { food, onadd, oncancel }: { food: Food; onadd: (i: MealItem) => void; oncancel: () => void } = $props();

  // svelte-ignore state_referenced_locally
  const all = units(food);
  const first = all[0]?.unit === 'portion' ? 0 : Math.max(0, all.findIndex((u) => u.unit === app.foodUnit));
  const START = { portion: '1', oz: '4', g: '100', ml: '250' };
  let chosen = $state(first);
  let text = $state(START[all[first]?.unit ?? 'g']);
  const quantity = $derived(num(text));
  const item = $derived(quantity && all[chosen] ? makeItem(food, quantity, all[chosen]) : null);
</script>

<h2>{food.name}</h2>
<div class="row">
  <label>Amount<input bind:value={text} inputmode="decimal" autocomplete="off" /></label>
  <label>Unit
    <select bind:value={chosen}>{#each all as u, i (i)}<option value={i}>{u.label}</option>{/each}</select>
  </label>
</div>
<p class="muted">{item ? macroText(item.macros) : 'Enter an amount.'}</p>
<div class="row">
  <button class="quiet" onclick={oncancel}>Back</button>
  <button class="primary" onclick={() => item && onadd(item)} disabled={!item}>Add</button>
</div>

<style>
  .row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; }
</style>
