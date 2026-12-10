<script lang="ts">
  import FoodPicker from './FoodPicker.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { amountFor, ideaText, macroText, makeItem, type Food, type MacroKey } from '../../core/food.ts';
  import { num } from '../../core/workout.ts';

  let want = $state('50');
  let macro = $state<MacroKey>('proteinG');
  let food = $state.raw<Food | null>(null);
  let saving = $state(false);
  let error = $state('');

  const amount = $derived(food && amountFor(food, macro, num(want) ?? 0));
  const item = $derived(food && amount && makeItem(food, amount.quantity, amount.unit));

  async function save(status: 'eaten' | 'planned') {
    saving = true;
    error = '';
    try {
      await app.log('meal', { status, items: [item] });
      location.replace('#/nutrition');
    } catch {
      error = "It couldn't be saved. Please try again.";
      saving = false;
    }
  }
</script>

<p class="muted">How much of a food gives you what you need?</p>
<section class="card">
  <div class="row">
    <label>I want<input bind:value={want} inputmode="decimal" autocomplete="off" /></label>
    <label>Of
      <select bind:value={macro}>
        <option value="proteinG">g protein</option><option value="carbsG">g carbs</option><option value="fatG">g fat</option><option value="kcal">calories</option>
      </select>
    </label>
  </div>
  {#if food}
    <p>From <b>{food.name}</b></p>
    <button class="quiet" onclick={() => (food = null)}>Choose another food</button>
  {:else}
    <FoodPicker onpick={(f) => (food = f)} />
  {/if}
</section>

{#if food}
  <section class="card" aria-live="polite">
    {#if amount && item}
      <p class="big">{ideaText(amount.quantity, amount.unit, app.foodUnit)}</p>
      <p class="muted">{macroText(item.macros)}</p>
      <div class="row">
        <button class="quiet" onclick={() => save('planned')} disabled={saving}>Plan it</button>
        <button class="primary" onclick={() => save('eaten')} disabled={saving}>I ate this</button>
      </div>
    {:else}
      <p class="muted">{num(want) ? `${food.name} doesn't have any.` : 'Enter how much you want.'}</p>
    {/if}
    {#if error}<p class="error" role="alert">{error}</p>{/if}
  </section>
{/if}

<style>
  .row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; }
  .big { font-size: 28px; font-weight: 700; line-height: 1.2; }
</style>
