<script lang="ts">
  import StatusChip from '../../app/StatusChip.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { localDate } from '../../core/dates.ts';
  import { doneSets, draftFromLog, draftFromPlan, history, isDone, minutes, newDraft, totalVolume, upcoming, type Draft, type PlanSession } from '../../core/workout.ts';

  const today = $derived(localDate(new Date(app.now)));
  const all = $derived(app.workouts);
  const plan = $derived(app.workoutPlan);
  const sessions = $derived(upcoming(plan.sessions, all, today));
  const last = $derived(all[0]);
  let shown = $state(10);
  let error = $state('');

  async function start(draft: Draft) {
    error = '';
    try {
      await app.saveDraft(draft);
      location.hash = '#/log';
    } catch {
      error = "HudFit couldn't start a workout on this phone. Please try again.";
    }
  }
  const startPlanned = (s: PlanSession) => start(draftFromPlan(s, app.defaultRest, (id) => history(all, app.library, id)[0]?.exercise));
  const day = (d: string) => (d === today ? 'Today' : new Date(`${d}T12:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }));
</script>

{#if app.draft}
  <section class="card">
    <h2>Workout in progress</h2>
    <p class="muted">{doneSets(app.draft)} {doneSets(app.draft) === 1 ? 'set' : 'sets'} done</p>
    <a class="button primary" href="#/log">Continue</a>
  </section>
{:else}
  <section class="card">
    <h2>Start a workout</h2>
    <button class="primary" onclick={() => start(newDraft(app.defaultRest))}>Start empty</button>
    {#if last}<button class="quiet" onclick={() => start(draftFromLog(last, app.defaultRest))}>Repeat {day(last.date).toLowerCase() === 'today' ? "today's" : `${day(last.date)}'s`} workout</button>{/if}
  </section>
{/if}
{#if error}<p class="error" role="alert">{error}</p>{/if}

{#if sessions.length}
  <section class="card">
    <h2>Your plan</h2>
    {#if plan.whyThisFits}<p class="muted">{plan.whyThisFits}</p>{/if}
    {#each sessions as s (s.id + s.date)}
      {@const done = isDone(s, all)}
      <div class="session">
        <div>
          <b>{s.title}</b>{#if done}<span class="done"> ✓ Done</span>{/if}
          <p class="muted small">{s.date < today ? 'Missed · ' : ''}{day(s.date)}{s.run ? ` · ${s.run.minutes} min ${s.run.style}` : s.minutes ? ` · ${s.minutes} min` : ''}</p>
          {#if s.adjusted}<p class="small">{s.adjusted}</p>{/if}
          {#if s.note}<p class="small">{s.note}</p>{/if}
          {#if s.run?.instructions}<p class="small">{s.run.instructions}</p>{/if}
          {#if s.exercises?.length}<p class="muted small">{s.exercises.map((x) => x.name).join(', ')}</p>{/if}
        </div>
        {#if s.kind === 'lift' && !done && !app.draft}<button class={s.date <= today ? 'primary' : 'quiet'} onclick={() => startPlanned(s)}>Start</button>{/if}
      </div>
    {/each}
  </section>
{/if}

<section class="card">
  <h2>History</h2>
  {#each all.slice(0, shown) as w (w.id)}
    <a class="past" href="#/past/{w.id}">
      <span><b>{day(w.date)}</b> <span class="muted small">{minutes(w)} min · {totalVolume(w.exercises).toLocaleString()} lb</span></span>
      <span class="muted small names">{w.exercises.map((x) => x.name).join(', ')}</span>
    </a>
  {:else}
    <p class="muted">Finished workouts show up here.</p>
  {/each}
  {#if all.length > shown}<button class="quiet" onclick={() => (shown += 20)}>Show more</button>{/if}
</section>
<StatusChip />

<style>
  .session { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px; align-items: center; border-top: 1px solid var(--line); padding-top: 12px; overflow-wrap: anywhere; }
  .done { color: var(--good); }
  .past { display: grid; border-top: 1px solid var(--line); padding-top: 12px; color: var(--ink); text-decoration: none; grid-template-columns: minmax(0, 1fr); }
  .names { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
