<script lang="ts">
  import Term from '../../app/Term.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { est1rm, history, muscleLabel, setText } from '../../core/workout.ts';

  let { param }: { param: string } = $props();
  const past = $derived(history(app.workouts, app.library, param));
  const best = $derived(Math.max(0, ...past.map((p) => est1rm(p.exercise.sets) ?? 0)));
  const name = $derived(app.library.find((x) => x.id === param)?.name ?? past[0]?.exercise.name ?? 'Exercise');
  const muscles = $derived(muscleLabel(app.library, { name, exerciseId: param }));
  const day = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
</script>

<h2>{name}</h2>
{#if muscles}<p class="muscles">{muscles.main}{#if muscles.secondary}<br /><span class="muted small">Also: {muscles.secondary}</span>{/if}</p>{/if}
{#if best}
  <section class="card">
    <div class="row"><span class="muted">Best estimated <Term term="1RM" /></span><b>{Math.round(best)} lb</b></div>
    <p class="muted small">The most you could probably lift once, based on your sets of 12 reps or fewer.</p>
  </section>
{/if}
{#each past as { workout, exercise }, i (i)}
  {@const e = est1rm(exercise.sets)}
  <a class="card" href="#/past/{workout.id}">
    <div class="row"><b>{day(workout.date)}</b>{#if exercise.rpe}<span class="muted">RPE {exercise.rpe}</span>{/if}</div>
    <p>{exercise.sets.map((s) => (s.warmup ? `(${setText(s)})` : setText(s))).join(', ')}</p>
    {#if e}<p class="muted small">Estimated 1RM: {Math.round(e)} lb</p>{/if}
  </a>
{:else}
  <p class="card">No workouts with this exercise yet.</p>
{/each}

<style>
  .row { display: flex; justify-content: space-between; gap: 12px; }
  a.card { color: var(--ink); text-decoration: none; }
</style>
