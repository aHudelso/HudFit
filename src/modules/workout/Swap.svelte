<script lang="ts">
  import NewPhotos from '../../app/NewPhotos.svelte';
  import PhotoButton from '../../app/PhotoButton.svelte';
  import type { NewPhoto } from '../../app/photos.ts';
  import { app } from '../../app/state.svelte.ts';
  import { exerciseKey, findExercise, type DraftExercise } from '../../core/workout.ts';
  import { search } from './library.ts';

  /** Picks another exercise for today only: the plan's suggestions, anything in the library, or a new one. */
  let { exercise, onswap, oncancel }: { exercise: DraftExercise; onswap: (to: { name: string; exerciseId?: string }, photos: NewPhoto[]) => void; oncancel: () => void } = $props();

  let query = $state('');
  let adding = $state(false);
  let name = $state('');
  let photos = $state<NewPhoto[]>([]);

  const current = $derived(exerciseKey(app.library, exercise));
  const suggested = $derived((exercise.substitutes ?? []).filter((s) => s.exerciseId !== current));
  const recent = $derived([...new Set(app.workouts.slice(0, 30).flatMap((w) => w.exercises.map((x) => exerciseKey(app.library, x))))]);
  const matches = $derived(query.trim() ? search(app.library, query, recent).filter((x) => x.id !== current) : []);
  // Names typed before that Claude hasn't added to the library yet.
  const typed = $derived(
    query.trim()
      ? [...new Set(app.workouts.slice(0, 30).flatMap((w) => w.exercises).filter((x) => !x.exerciseId && !findExercise(app.library, x.name)).map((x) => x.name))]
          .filter((n) => n.toLowerCase().includes(query.trim().toLowerCase()) && n !== exercise.name).slice(0, 4)
      : [],
  );
  const exact = $derived(!!findExercise(app.library, query) || typed.some((n) => n.toLowerCase() === query.trim().toLowerCase()));

  function startNew() {
    name = query.trim();
    adding = true;
  }
  function addNew(e: SubmitEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    // A name that's already in the library is a swap to it, not a new exercise.
    const known = findExercise(app.library, name);
    onswap(known ? { name: known.name, exerciseId: known.id } : { name: name.trim() }, photos);
  }
  $effect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)));
</script>

<section class="swap" aria-label="Swap {exercise.name}">
  <h3>Swap {exercise.name} for…</h3>
  <p class="muted small">Just for today. Your plan stays the same.</p>
  {#if !adding}
    {#if suggested.length}
      <div class="list" aria-label="Suggested">
        {#each suggested as s (s.exerciseId)}<button onclick={() => onswap(s, [])}>{s.name}</button>{/each}
      </div>
    {/if}
    <label>Or search every exercise<input id="swap-search-{exercise.key}" bind:value={query} placeholder="Such as row or press" autocomplete="off" /></label>
    {#if query.trim()}
      <div class="list">
        {#each typed as n (n)}<button onclick={() => onswap({ name: n }, [])}>{n}</button>{/each}
        {#each matches as x (x.id)}<button onclick={() => onswap({ name: x.name, exerciseId: x.id }, [])}>{x.name}</button>{/each}
        {#if !exact}<button class="new" onclick={startNew}>+ Add new exercise: “{query.trim()}”</button>{/if}
      </div>
    {:else}
      <button class="quiet" onclick={startNew}>+ Add new exercise</button>
    {/if}
    <button class="quiet" onclick={oncancel}>Cancel</button>
  {:else}
    <form class="new-form" onsubmit={addNew}>
      <div class="named">
        <label for="new-exercise-{exercise.key}">Exercise name</label>
        <PhotoButton room={3 - photos.length} label="Add a photo of the equipment" onadd={(p) => photos.push(...p)} />
      </div>
      <input id="new-exercise-{exercise.key}" bind:value={name} maxlength="60" placeholder="Such as plate-loaded chest press" autocomplete="off" />
      <NewPhotos bind:photos label="Equipment photo" />
      <p class="muted small">A photo is optional. {app.assistant} learns which muscles it works at your next sync.</p>
      <button class="primary" disabled={!name.trim()}>Add and log sets</button>
      <button type="button" class="quiet" onclick={() => (adding = false)}>Back</button>
    </form>
  {/if}
</section>

<style>
  .swap, .new-form { display: grid; gap: 10px; }
  h3, p { margin: 0; }
  .list { display: grid; grid-template-columns: minmax(0, 1fr); }
  .list button { background: none; border-radius: 0; border-top: 1px solid var(--line); justify-content: start; text-align: left; padding: 8px 4px; font-weight: 500; overflow-wrap: anywhere; }
  .list .new { color: var(--accent); }
  .named { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
</style>
