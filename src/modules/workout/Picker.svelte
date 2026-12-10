<script lang="ts">
  import { app } from '../../app/state.svelte.ts';
  import { exerciseKey, findExercise, type LibraryExercise } from '../../core/workout.ts';
  import { search } from './library.ts';

  let { onpick, oncancel }: { onpick: (x: LibraryExercise | { name: string }) => void; oncancel: () => void } = $props();

  let query = $state('');
  const recent = $derived([...new Set(app.workouts.slice(0, 30).flatMap((w) => w.exercises.map((x) => exerciseKey(app.library, x))))]);
  const matches = $derived(search(app.library, query, recent));
  // Exercises typed in before that Claude hasn't added to the library yet.
  const typed = $derived(
    [...new Set(app.workouts.slice(0, 30).flatMap((w) => w.exercises).filter((x) => !x.exerciseId && !findExercise(app.library, x.name)).map((x) => x.name))]
      .filter((n) => n.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 4),
  );
  const isNew = $derived(query.trim() && !findExercise(app.library, query) && !typed.some((n) => n.toLowerCase() === query.trim().toLowerCase()));
</script>

<section class="card">
  <label>Exercise<input id="exercise-search" bind:value={query} placeholder="Search, or type your own name for it" autocomplete="off" /></label>
  <div class="list">
    {#if isNew}<button onclick={() => onpick({ name: query.trim() })}>Add “{query.trim()}”</button>{/if}
    {#each typed as name (name)}<button onclick={() => onpick({ name })}>{name}</button>{/each}
    {#each matches as x (x.id)}<button onclick={() => onpick(x)}>{x.name}</button>{/each}
  </div>
  <button class="quiet" onclick={oncancel}>Cancel</button>
</section>

<style>
  .list { display: grid; grid-template-columns: minmax(0, 1fr); }
  .list button { background: none; border-radius: 0; border-top: 1px solid var(--line); justify-content: start; text-align: left; padding: 8px 4px; font-weight: 500; overflow-wrap: anywhere; }
</style>
