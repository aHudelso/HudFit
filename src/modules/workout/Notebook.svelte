<script lang="ts">
  import { app } from '../../app/state.svelte.ts';
  import { localIso } from '../../core/dates.ts';
  import { doneSets, draftExercise, exerciseKey, finish, history, muscleLabel, newPhotos, num, setText, totalVolume, undoneSets, volume, type DraftExercise, type DraftSet, type LibraryExercise, type Rest } from '../../core/workout.ts';
  import Term from '../../app/Term.svelte';
  import Picker from './Picker.svelte';
  import Swap from './Swap.svelte';
  import type { NewPhoto } from '../../app/photos.ts';
  import { localDate } from '../../core/dates.ts';
  import { photoPath } from '../../core/sync.ts';
  import SetEditor from './SetEditor.svelte';

  const RPE: [number, string][] = [[10, "couldn't do more"], [9, '1 rep left'], [8, '2 reps left'], [7, '3 reps left'], [6, '4 reps left'], [5, 'medium'], [4, 'fairly easy'], [3, 'easy'], [2, 'very easy'], [1, 'like a warm-up']];
  const STRENGTH = ['Weak', 'Below average', 'Normal', 'Strong', 'Very strong'];

  const d = $derived(app.draft);
  let open = $state<{ key: string; i: number } | null>(null);
  let details = $state<string | null>(null);
  let swapping = $state<string | null>(null);
  let adding = $state(false);
  let finishing = $state(false);
  let saving = $state(false);
  let error = $state('');
  let weight = $state('');

  // Save every change, so nothing is lost if the app closes.
  $effect(() => {
    if (!app.draft) return;
    app.saveDraft($state.snapshot(app.draft), false).catch(() => (error = "This workout can't be saved on your phone right now. Keep the app open and try again."));
  });

  const lastTime = (x: { name: string; exerciseId?: string }) => history(app.workouts, app.library, exerciseKey(app.library, x)).find((p) => p.workout.id !== app.draft?.replaces);

  function add(x: LibraryExercise | { name: string }) {
    const item = 'id' in x ? { name: x.name, exerciseId: x.id } : { name: x.name };
    app.draft!.exercises.push(draftExercise(item, lastTime(item)?.exercise));
    adding = false;
    const added = app.draft!.exercises.at(-1)!;
    if (!added.sets.length) addSet(added);
  }
  function addSet(x: DraftExercise) {
    const prev = x.sets.at(-1);
    x.sets.push({ reps: prev?.reps ?? null, weightLb: prev?.weightLb ?? null, warmup: false, note: '', done: false });
    open = { key: x.key, i: x.sets.length - 1 };
  }
  function saveSet(x: DraftExercise, i: number, s: DraftSet) {
    x.sets[i] = { ...s, done: true };
    app.draft!.lastSetAt = localIso();
    open = null;
  }
  function removeSet(x: DraftExercise, i: number) {
    x.sets.splice(i, 1);
    open = null;
  }
  function removeExercise(x: DraftExercise) {
    if (x.sets.some((s) => s.done) && !confirm(`Remove ${x.name} and its sets?`)) return;
    app.draft!.exercises = app.draft!.exercises.filter((e) => e.key !== x.key);
    open = null;
  }
  /** Moves an exercise up (-1) or down (1). The new order is saved with today's workout only, not the plan. */
  function move(x: DraftExercise, by: number) {
    const list = app.draft!.exercises;
    const from = list.findIndex((e) => e.key === x.key);
    const to = Math.max(0, Math.min(list.length - 1, from + by));
    if (from < 0 || to === from) return;
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item);
  }

  // Dragging an exercise by its handle. The card follows the finger, and drops where it's let go.
  let drag = $state<{ key: string; startY: number; dy: number; mids: number[]; from: number } | null>(null);
  function startDrag(e: PointerEvent, x: DraftExercise) {
    const cards = [...document.querySelectorAll<HTMLElement>('article.exercise')];
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag = { key: x.key, startY: e.clientY, dy: 0, mids: cards.map((c) => { const r = c.getBoundingClientRect(); return r.top + r.height / 2; }), from: app.draft!.exercises.findIndex((ex) => ex.key === x.key) };
  }
  function moveDrag(e: PointerEvent) {
    if (drag) drag.dy = e.clientY - drag.startY;
  }
  function endDrag(x: DraftExercise) {
    if (!drag) return;
    const y = drag.mids[drag.from] + drag.dy;
    const to = drag.mids.filter((m, i) => i !== drag!.from && m < y).length;
    drag = null;
    move(x, to - app.draft!.exercises.findIndex((ex) => ex.key === x.key));
  }
  function handleKey(e: KeyboardEvent, x: DraftExercise) {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      move(x, e.key === 'ArrowUp' ? -1 : 1);
      requestAnimationFrame(() => document.getElementById(`handle-${x.key}`)?.focus());
    }
  }

  /** Replaces an exercise for today only. The plan doesn't change. */
  function swap(x: DraftExercise, to: { name: string; exerciseId?: string }, photos: NewPhoto[] = []) {
    const fresh = draftExercise(to);
    const last = lastTime(fresh)?.exercise.sets.find((s) => !s.warmup);
    const sets = x.sets.map((s) => ({ ...s, weightLb: s.warmup ? null : (last?.weightLb ?? null), done: false }));
    const i = app.draft!.exercises.findIndex((e) => e.key === x.key);
    // Remember what was planned, even after a second swap.
    const from = x.swappedFrom ?? { name: x.name, ...(x.exerciseId ? { exerciseId: x.exerciseId } : {}) };
    const day = localDate(new Date(app.draft!.startedAt));
    app.draft!.exercises[i] = {
      ...fresh, sets: sets.length ? sets : [{ reps: null, weightLb: null, warmup: false, note: '', done: false }], targetRpe: x.targetRpe, substitutes: x.substitutes,
      ...(from.name !== fresh.name ? { swappedFrom: from } : {}),
      ...(photos.length ? { photos: photos.map((p) => ({ path: photoPath(day), base64: p.base64 })) } : {}),
    };
    photos.forEach((p) => URL.revokeObjectURL(p.url));
    [details, swapping] = [null, null];
    open = { key: fresh.key, i: Math.max(0, app.draft!.exercises[i].sets.findIndex((s) => !s.warmup)) };
  }

  const lb = $derived(num(weight));
  async function weigh(e: SubmitEvent) {
    e.preventDefault();
    if (lb === null || lb < 50 || lb > 1000) return;
    try {
      await app.log('weighin', { weightLb: lb, workoutId: app.draft!.id });
      app.draft!.weighed = lb;
    } catch {
      error = "Your weight couldn't be saved. Please try again.";
    }
  }
  async function save() {
    if (saving || !app.draft) return;
    saving = true;
    error = '';
    const { id, replaces } = app.draft;
    try {
      const draft = $state.snapshot(app.draft);
      await app.log('workout', finish(draft), newPhotos(draft));
      await app.saveDraft(null);
      location.replace(`#/past/${id}`);
    } catch {
      error = `Your ${replaces ? 'changes' : 'workout'} couldn't be saved. Everything is still here, so please try again.`;
    }
    saving = false;
  }
  async function discard() {
    if (!confirm(app.draft?.replaces ? 'Discard your changes?' : 'Discard this workout? Nothing in it will be saved.')) return;
    await app.saveDraft(null);
    location.replace('#/workout');
  }
</script>

{#if d}
  {#if d.replaces}
    <p class="card">You're correcting a saved workout.</p>
  {:else if d.weighed}
    <p class="muted">Weighed in at {d.weighed} lb</p>
  {:else}
    <form class="card weigh" onsubmit={weigh}>
      <label for="gym-weight">Gym scale weight <span class="muted">(optional)</span></label>
      <input id="gym-weight" inputmode="decimal" bind:value={weight} placeholder="lb" autocomplete="off" />
      <button class="quiet" disabled={lb === null || lb < 50 || lb > 1000}>Save</button>
    </form>
  {/if}

  {#each d.exercises as x (x.key)}
    {@const last = lastTime(x)}
    <!-- The sets to beat, under the coach note: working sets only, and nothing if it's never been logged. -->
    {@const lastSets = last?.exercise.sets.filter((s) => !s.warmup) ?? []}
    <article class="card exercise" class:dragging={drag?.key === x.key} style:transform={drag?.key === x.key ? `translateY(${drag.dy}px)` : undefined}>
      <div class="top">
        {#if d.exercises.length > 1}
          <button id="handle-{x.key}" class="handle" aria-label="Move {x.name}. Drag, or use the up and down arrow keys" onpointerdown={(e) => startDrag(e, x)} onpointermove={moveDrag} onpointerup={() => endDrag(x)} onpointercancel={() => (drag = null)} onkeydown={(e) => handleKey(e, x)}>
            <svg viewBox="0 0 12 20" aria-hidden="true"><circle cx="3" cy="4" r="1.6" /><circle cx="9" cy="4" r="1.6" /><circle cx="3" cy="10" r="1.6" /><circle cx="9" cy="10" r="1.6" /><circle cx="3" cy="16" r="1.6" /><circle cx="9" cy="16" r="1.6" /></svg>
          </button>
        {/if}
        <button class="name" aria-expanded={details === x.key} onclick={() => (details = details === x.key ? null : x.key)}>
          <b>{x.name}</b>
          {#if x.planNote}<span class="small">{x.planNote}</span>{/if}
          {#if lastSets.length}<span class="muted small">Last time: {lastSets.map(setText).join(', ')}{last?.exercise.rpe ? ` at RPE ${last.exercise.rpe}` : ''}</span>{/if}
          {#if x.note && details !== x.key}<span class="small">{x.note}</span>{/if}
        </button>
        <select class="rpe" class:rated={x.rpe} aria-label="RPE for {x.name}" bind:value={x.rpe}>
          <option value={undefined}>{x.targetRpe ? `Aim ${x.targetRpe}` : 'RPE'}</option>
          {#if x.rpe && x.rpe % 1}<option value={x.rpe}>RPE {x.rpe}</option>{/if}
          {#each RPE as [n, hint] (n)}<option value={n}>RPE {n}: {hint}</option>{/each}
        </select>
      </div>

      {#if details === x.key}
        {@const m = muscleLabel(app.library, x)}
        {#if m}<p class="small"><span class="muscles">{m.main}</span>{#if m.secondary}<br /><span class="muted">Also: {m.secondary}</span>{/if}</p>{/if}
        <label>Note<input id="note-{x.key}" bind:value={x.note} placeholder="Machine setting, how it felt…" /></label>
        {#if swapping === x.key}
          <Swap exercise={x} onswap={(to, photos) => swap(x, to, photos)} oncancel={() => (swapping = null)} />
        {:else}
          {#if x.swappedFrom}<p class="muted small">Swapped from {x.swappedFrom.name}</p>{/if}
          <button class="quiet" onclick={() => (swapping = x.key)}>Swap exercise</button>
        {/if}
        {#if d.exercises.length > 1}
          {@const at = d.exercises.findIndex((e) => e.key === x.key)}
          <div class="order">
            <button class="quiet" onclick={() => move(x, -1)} disabled={at === 0}>↑ Move up</button>
            <button class="quiet" onclick={() => move(x, 1)} disabled={at === d.exercises.length - 1}>↓ Move down</button>
          </div>
        {/if}
        <button class="danger" onclick={() => removeExercise(x)}>Remove exercise</button>
      {/if}

      <div class="sets">
        {#each x.sets as s, i (i)}
          {@const on = open?.key === x.key && open.i === i}
          <button class="set" class:done={s.done} class:on aria-expanded={on} aria-label="Set {i + 1}: {setText(s)}{s.warmup ? ', warm-up' : ''}{s.done ? ', done' : ', not done yet'}{s.note ? ', has a note' : ''}" onclick={() => (open = on ? null : { key: x.key, i })}>
            {#if s.warmup}<span class="small">W</span>{/if}{setText(s)}{#if s.note}<span class="dot" aria-hidden="true"></span>{/if}
          </button>
        {/each}
        <button class="set plus" aria-label="Add a set of {x.name}" onclick={() => addSet(x)}>+</button>
      </div>
      {#if open?.key === x.key && x.sets[open.i]}
        {@const i = open.i}
        {#key i}
          {@const before = x.sets.slice(0, i).findLastIndex((s) => s.done && s.reps !== null)}
          <SetEditor set={x.sets[i]} previous={before < 0 ? undefined : { n: before + 1, set: x.sets[before] }} onsave={(s) => saveSet(x, i, s)} onremove={() => removeSet(x, i)} />
        {/key}
      {/if}
      {#if volume(x.sets)}<p class="muted small">{volume(x.sets).toLocaleString()} lb</p>{/if}
    </article>
  {/each}

  {#if d.exercises.length}<p class="muted small">After each exercise, pick how hard it felt (<Term term="RPE" />).</p>{/if}
  {#if adding}
    <Picker onpick={add} oncancel={() => (adding = false)} />
  {:else}
    <button class={d.exercises.length ? 'quiet' : 'primary'} onclick={() => (adding = true)}>Add an exercise</button>
  {/if}

  <section class="card">
    <div class="total"><span class="muted">Total <Term term="Volume" text="volume" /></span><b>{totalVolume(d.exercises).toLocaleString()} lb</b></div>
    <div class="total">
      <span class="muted">Rest between sets</span>
      <select class="rest" aria-label="Rest between sets" bind:value={d.rest}>
        {#each ['short', 'medium', 'long'] as Rest[] as r (r)}<option value={r}>{r[0].toUpperCase() + r.slice(1)}</option>{/each}
      </select>
    </div>
    {#if !finishing}
      <button class="primary" disabled={!doneSets(d)} onclick={() => (finishing = true)}>Finish</button>
      {#if !doneSets(d)}<p class="muted small">Tap a set to confirm it. Sets you've done turn blue.</p>{/if}
    {:else}
      <h2>How strong did you feel?</h2>
      <div class="rating">
        {#each STRENGTH as label, i (label)}
          <button class:on={d.strengthRating === i + 1} aria-pressed={d.strengthRating === i + 1} aria-label="{i + 1}: {label}" onclick={() => (app.draft!.strengthRating = i + 1)}>{i + 1}</button>
        {/each}
      </div>
      <p class="muted small">{d.strengthRating ? STRENGTH[d.strengthRating - 1] : '1 is weak, 5 is very strong'}</p>
      <label>Workout note <textarea id="workout-note" rows="2" bind:value={d.note} placeholder="Optional"></textarea></label>
      {#if undoneSets(d)}<p class="warn">{undoneSets(d)} {undoneSets(d) === 1 ? "set isn't" : "sets aren't"} confirmed and won't be saved.</p>{/if}
      <button class="primary" disabled={saving || !doneSets(d)} onclick={save}>{d.replaces ? 'Save changes' : 'Save workout'}</button>
      <button class="quiet" onclick={() => (finishing = false)}>Keep going</button>
    {/if}
    {#if error}<p class="error" role="alert">{error}</p>{/if}
  </section>
  <button class="danger" onclick={discard}>{d.replaces ? 'Discard changes' : 'Discard workout'}</button>
{:else}
  <section class="card">
    <p>There's no workout in progress.</p>
    <a class="button primary" href="#/workout">Go to Workout</a>
  </section>
{/if}

<style>
  .weigh { grid-template-columns: minmax(0, 1fr) 84px auto; align-items: center; gap: 8px; }
  .top { display: grid; grid-template-columns: minmax(0, 1fr) 92px; gap: 10px; align-items: start; }
  .top:has(.handle) { grid-template-columns: 32px minmax(0, 1fr) 92px; gap: 6px; }
  .handle { background: none; padding: 0; min-height: 44px; width: 32px; display: grid; place-items: center; color: var(--muted); touch-action: none; cursor: grab; }
  .handle svg { width: 12px; height: 20px; fill: currentColor; }
  .dragging { position: relative; z-index: 2; box-shadow: 0 8px 24px rgb(0 0 0 / 0.5); transition: none; }
  .order { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .name { background: none; padding: 0; display: grid; justify-items: start; justify-content: stretch; text-align: left; font-weight: 400; overflow-wrap: anywhere; min-height: 44px; }
  .rpe { padding: 8px 10px; min-height: 44px; color: var(--muted); text-overflow: ellipsis; }
  .rpe.rated { color: var(--ink); border-color: var(--accent); }
  .sets { display: flex; flex-wrap: wrap; gap: 8px; }
  .set { min-width: 64px; padding: 0 12px; gap: 6px; background: transparent; border: 1px dashed #4a5d80; color: var(--muted); font-variant-numeric: tabular-nums; }
  .set.done { background: var(--accent-soft); border: 1px solid transparent; color: var(--ink); }
  .set.on { outline: 2px solid var(--accent); }
  .set.plus { min-width: 48px; border-style: solid; border-color: var(--line); color: var(--accent); font-size: 22px; }
  .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--warn); }
  .total { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .rest { width: 120px; }
  .rating { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
  .rating button { padding: 0; background: var(--bg); }
  .rating button.on { background: var(--accent-strong); color: #fff; }
  .warn { color: var(--warn); }
</style>
