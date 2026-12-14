<script lang="ts">
  import Photos from '../../app/Photos.svelte';
  import GarminFile from './GarminFile.svelte';
  import Term from '../../app/Term.svelte';
  import StatusChip from '../../app/StatusChip.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { localDate } from '../../core/dates.ts';
  import { draftToEdit, exerciseKey, minutes, setText, totalVolume, volume } from '../../core/workout.ts';

  let { param }: { param: string } = $props();
  const w = $derived(app.workouts.find((x) => x.id === param));
  const garmin = $derived(app.garminFiles.find((f) => f.workoutId === param));
  let error = $state('');

  async function edit() {
    error = '';
    if (app.draft) return void (error = 'Finish or discard the workout in progress first.');
    try {
      await app.saveDraft(draftToEdit(w!));
      location.hash = '#/log';
    } catch {
      error = "That didn't work. Please try again.";
    }
  }
  async function remove() {
    if (!confirm('Delete this workout?')) return;
    try {
      await app.log('workout', { replaces: w!.id, deleted: true, date: w!.date ?? localDate() });
      location.replace('#/workout');
    } catch {
      error = "It couldn't be deleted. Please try again.";
    }
  }
</script>

{#if w}
  <p class="muted">{new Date(`${w.date}T12:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p>
  <section class="card">
    <dl>
      <dt>Time</dt><dd>{minutes(w)} min</dd>
      <dt>Total <Term term="Volume" text="volume" /></dt><dd>{totalVolume(w.exercises).toLocaleString()} lb</dd>
      {#if w.strengthRating}<dt>Felt</dt><dd>{w.strengthRating} of 5</dd>{/if}
      {#if w.rest}<dt>Rest</dt><dd>{w.rest}</dd>{/if}
    </dl>
    {#if w.note}<p class="note">{w.note}</p>{/if}
  </section>
  {#each w.exercises as x, n (n)}
    <article class="card">
      <div class="top"><a href="#/exercise/{encodeURIComponent(exerciseKey(app.library, x))}">{x.name}</a>{#if x.rpe}<span class="muted rpe"><Term term="RPE" /> {x.rpe}</span>{/if}</div>
      {#if x.swappedFrom}<p class="muted small">Swapped from {x.swappedFrom.name}</p>{/if}
      {#if x.photos?.length}<Photos paths={x.photos} label="Equipment photo" />{/if}
      {#if x.note}<p class="note">{x.note}</p>{/if}
      <ul>
        {#each x.sets as s, i (i)}
          <li>{setText(s)}{#if s.warmup}<span class="muted"> warm-up</span>{/if}{#if s.note}<span class="note muted">: {s.note}</span>{/if}</li>
        {/each}
      </ul>
      <p class="muted small">{volume(x.sets).toLocaleString()} lb</p>
    </article>
  {/each}
  {#if garmin}<GarminFile file={garmin} />{/if}
  <StatusChip />
  <button class="quiet" onclick={edit}>Correct this workout</button>
  <button class="danger" onclick={remove}>Delete workout</button>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
{:else}
  <p class="card">That workout isn't here anymore.</p>
{/if}

<style>
  dl { display: grid; grid-template-columns: auto 1fr; gap: 6px 16px; margin: 0; }
  dt { color: var(--muted); }
  dd { margin: 0; }
  .top { display: flex; justify-content: space-between; gap: 12px; font-weight: 600; overflow-wrap: anywhere; }
  .rpe { white-space: nowrap; }
  ul { list-style: none; padding: 0; font-variant-numeric: tabular-nums; }
  .note { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
