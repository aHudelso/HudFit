<script lang="ts">
  import { app } from '../../app/state.svelte.ts';
  import { search, type Food } from '../../core/food.ts';

  let { onpick }: { onpick: (f: Food) => void } = $props();
  let query = $state('');
  const matches = $derived(search(app.foods, query, 10));
</script>

<label>Food<input bind:value={query} placeholder="Search foods" autocomplete="off" /></label>
<div class="list">
  {#each matches as f (`${f.source}/${f.id}`)}
    <button onclick={() => onpick(f)}><span>{f.name}</span>{#if f.source === 'library'}<span class="muted small">Yours</span>{/if}</button>
  {:else}
    {#if query.trim()}<p class="muted">No match. Describe it under <b>Log a meal</b> instead, and {app.assistant} will count it.</p>{/if}
  {/each}
</div>

<style>
  .list { display: grid; grid-template-columns: minmax(0, 1fr); }
  .list button { background: none; border-radius: 0; border-top: 1px solid var(--line); justify-content: space-between; gap: 12px; text-align: left; padding: 8px 4px; font-weight: 500; overflow-wrap: anywhere; }
</style>
