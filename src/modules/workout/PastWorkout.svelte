<script lang="ts">
  import Photos from '../../app/Photos.svelte';
  import GarminFile from './GarminFile.svelte';
  import Term from '../../app/Term.svelte';
  import StatusChip from '../../app/StatusChip.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { localDate } from '../../core/dates.ts';
  import { ulid } from '../../core/ids.ts';
  import { draftToEdit, exerciseKey, minutes, setText, totalVolume, volume } from '../../core/workout.ts';

  let { param }: { param: string } = $props();
  const w = $derived(app.workouts.find((x) => x.id === param));
  // A file made before a rename still belongs to this workout.
  const garmin = $derived(w ? app.garminFiles.find((f) => app.workoutIds(w).includes(f.workoutId)) : undefined);
  const named = $derived(w ? app.titleOf(w) : null);
  let error = $state('');
  let renaming = $state(false);
  let name = $state('');
  let saving = $state(false);

  function startRename() {
    name = named?.by === 'none' ? '' : (named?.text ?? '');
    renaming = true;
  }
  /** A rename saves a copy of the workout with the new name, which replaces it. Blank goes back to the plan's or Claude's name. */
  async function rename(e: SubmitEvent) {
    e.preventDefault();
    if (!w || saving) return;
    const title = name.trim().slice(0, 60);
    if (title === (w.title ?? '') || (!w.title && named && title === named.text)) return void (renaming = false);
    saving = true;
    error = '';
    const { id: replaces, loggedAt: _l, type: _t, schemaVersion: _s, title: _old, ...rest } = w;
    const id = ulid();
    try {
      await app.log('workout', { ...rest, id, replaces, ...(title ? { title } : {}) });
      renaming = false;
      location.replace(`#/past/${id}`);
    } catch {
      error = "The new name couldn't be saved. Please try again.";
    }
    saving = false;
  }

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
  {#if renaming}
    <form class="card rename" onsubmit={rename}>
      <label>Name this workout<input id="workout-name" bind:value={name} maxlength="60" autocomplete="off" placeholder={named?.by === 'you' ? 'Leave blank to go back to the planned name' : named?.text} /></label>
      <p class="muted small">Name it for what you did, such as "Back & biceps". Leave it blank to use {app.assistant}'s or the plan's name.</p>
      <div class="row">
        <button type="button" class="quiet" onclick={() => (renaming = false)}>Cancel</button>
        <button class="primary" disabled={saving}>Save</button>
      </div>
    </form>
  {:else}
    <div class="name">
      <div>
        <h2>{named?.text}</h2>
        {#if named?.by === 'claude'}<p class="muted small">Named by {app.assistant}{named.why ? `: ${named.why}` : ''}</p>{/if}
      </div>
      <button class="quiet" onclick={startRename}>Rename</button>
    </div>
  {/if}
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
  .name { display: flex; align-items: center; justify-content: space-between; gap: 12px; overflow-wrap: anywhere; }
  .name h2 { margin: 0; }
  .name .quiet { flex: none; }
  .rename { display: grid; gap: 10px; }
  .rename .row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 6px 16px; margin: 0; }
  dt { color: var(--muted); }
  dd { margin: 0; }
  .top { display: flex; justify-content: space-between; gap: 12px; font-weight: 600; overflow-wrap: anywhere; }
  .rpe { white-space: nowrap; }
  ul { list-style: none; padding: 0; font-variant-numeric: tabular-nums; }
  .note { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
