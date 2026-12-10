<script lang="ts">
  import AmountPicker from './AmountPicker.svelte';
  import FoodPicker from './FoodPicker.svelte';
  import { amountText, macroText, scale, sumItems, type Food, type Macros, type MealItem } from '../../core/food.ts';
  import { num } from '../../core/workout.ts';

  /** Lets the user add, fix and remove foods. Changing an amount rescales its macros. */
  let { items = $bindable() }: { items: MealItem[] } = $props();

  let adding = $state(false);
  let food = $state.raw<Food | null>(null);
  let open = $state<number | null>(null);

  const FIELDS: [keyof Macros, string][] = [['kcal', 'Calories'], ['proteinG', 'Protein (g)'], ['carbsG', 'Carbs (g)'], ['fatG', 'Fat (g)']];
  const change = (i: number, more: Partial<MealItem>) => (items = items.map((x, n) => (n === i ? { ...x, ...more } : x)));

  function setQuantity(i: number, text: string) {
    const q = num(text), { amount, macros } = items[i];
    if (q && amount) change(i, { amount: { ...amount, quantity: q }, macros: scale(macros, q / amount.quantity) });
  }
  function setMacro(i: number, key: keyof Macros, text: string) {
    const n = num(text);
    if (n !== null) change(i, { macros: { ...items[i].macros, [key]: n } });
  }
  function remove(i: number) {
    items = items.filter((_, n) => n !== i);
    open = null;
  }
  function done() {
    food = null;
    adding = false;
  }
  function add(x: MealItem) {
    items = [...items, x];
    done();
  }
</script>

{#each items as x, i (i)}
  <div class="item">
    <button class="top" onclick={() => (open = open === i ? null : i)} aria-expanded={open === i}>
      <span><b>{x.name}</b>{#if x.amount}<br /><span class="muted">{amountText(x.amount)}</span>{/if}</span>
      <span class="action">{open === i ? 'Close' : 'Change'}</span>
    </button>
    <p class="muted small">{macroText(x.macros)}</p>
    {#if open === i}
      <div class="fields">
        {#if x.amount}<label>Amount ({x.amount.unit === 'portion' ? x.amount.portionName : x.amount.unit})<input value={x.amount.quantity} inputmode="decimal" onchange={(e) => setQuantity(i, e.currentTarget.value)} /></label>{/if}
        {#each FIELDS as [key, label] (key)}
          <label>{label}<input value={x.macros[key]} inputmode="decimal" onchange={(e) => setMacro(i, key, e.currentTarget.value)} /></label>
        {/each}
      </div>
      <button class="danger" onclick={() => remove(i)}>Remove {x.name}</button>
    {/if}
  </div>
{/each}
{#if items.length > 1}<p><b>Total</b> <span class="muted">{macroText(sumItems(items))}</span></p>{/if}

{#if food}
  {#key food}<AmountPicker {food} onadd={add} oncancel={() => (food = null)} />{/key}
{:else if adding || !items.length}
  <FoodPicker onpick={(f) => (food = f)} />
  {#if items.length}<button class="quiet" onclick={done}>Cancel</button>{/if}
{:else}
  <button class="quiet" onclick={() => (adding = true)}>Add a food</button>
{/if}

<style>
  .item { display: grid; gap: 6px; border-bottom: 1px solid var(--line); padding-bottom: 10px; }
  .top { background: none; justify-content: space-between; gap: 12px; padding: 0; text-align: left; font-weight: 400; overflow-wrap: anywhere; }
  .action { color: var(--accent); flex: none; }
  .fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  label { align-content: end; overflow-wrap: anywhere; }
</style>
