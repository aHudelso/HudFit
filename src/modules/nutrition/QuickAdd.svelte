<script lang="ts">
  import ItemsEditor from './ItemsEditor.svelte';
  import { app } from '../../app/state.svelte.ts';
  import type { MealItem } from '../../core/food.ts';
  import { isDate, today } from './day.svelte.ts';

  let { param }: { param: string } = $props();

  let items = $state.raw<MealItem[]>([]);
  let saving = $state(false);
  let error = $state('');

  async function save(status: 'eaten' | 'planned') {
    const date = isDate(param) ? param : today();
    saving = true;
    error = '';
    try {
      await app.log('meal', { date, status, items });
      location.replace(`#/nutrition/${date}`);
    } catch {
      error = "It couldn't be saved. Please try again.";
      saving = false;
    }
  }
</script>

<section class="card"><ItemsEditor bind:items /></section>
{#if items.length}
  <div class="row">
    <button class="quiet" onclick={() => save('planned')} disabled={saving}>Plan it</button>
    <button class="primary" onclick={() => save('eaten')} disabled={saving}>I ate this</button>
  </div>
{/if}
{#if error}<p class="error" role="alert">{error}</p>{/if}

<style>
  .row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; }
</style>
