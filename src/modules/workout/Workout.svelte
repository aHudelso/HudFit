<script lang="ts">
  import Jargon from '../../app/Jargon.svelte';
  import Term from '../../app/Term.svelte';
  import StatusChip from '../../app/StatusChip.svelte';
  import CoachBox from '../inbox/CoachBox.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { localDate, timeText } from '../../core/dates.ts';
  import { nextSets } from '../../core/progression.ts';
  import { STATUS } from '../../core/training.ts';
  import { doneSets, draftFromLog, draftFromPlan, history, minutes, muscleLabel, newDraft, setText, totalVolume, upcoming, type Draft, type PlanExercise, type PlanSession } from '../../core/workout.ts';

  const today = $derived(localDate(new Date(app.now)));
  const all = $derived(app.workouts);
  const plan = $derived(app.workoutPlan);
  const sessions = $derived(upcoming(plan.sessions, all, today));
  /** Planned sessions a message to the coach can be about. */
  const about = $derived(plan.sessions.filter((s) => s.date >= today && s.kind !== 'rest').map((s) => ({ id: s.id, label: `${new Date(s.date + 'T12:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}: ${s.title}` })));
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
  const next = (x: PlanExercise) => nextSets(x, history(all, app.library, x.exerciseId), plan);
  const startPlanned = (s: PlanSession) => start(draftFromPlan(s, app.defaultRest, next));
  const time = (s: PlanSession) => app.schedule.blocks.find((b) => b.sessionId === s.id && b.date === s.date && b.status !== 'cancelled')?.start;
  const ended = $derived(!!plan.endDate && plan.endDate < today);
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

{#if sessions.length || ended || !plan.sessions.length}
  <section class="card">
    <h2>Your plan</h2>
    {#if ended}
      <p class="warn">This plan has ended. Sync with {app.assistant} to get a new one.</p>
    {:else if !plan.sessions.length}
      <p class="muted">No plan yet. {app.assistant} writes one when you sync.</p>
    {/if}
    {#if plan.deload && !ended}<p class="warn">This is a lighter week (<Term term="Deload" text="deload" />), so your body can recover.</p>{/if}
    {#if plan.travel && !ended}<p class="warn">This plan is built around your trip.</p>{/if}
    {#if plan.whyThisFits && sessions.length}<p class="muted"><Jargon text={plan.whyThisFits} /></p>{/if}
    {#each sessions as s (s.id + s.date)}
      {@const done = app.done(s)}
      <div class="session">
        <div>
          <b>{s.title}</b>{#if done}<span class="done">{' '}✓ Done</span>{/if}
          <p class="muted small">{s.date < today ? 'Missed · ' : ''}{day(s.date)}{time(s) && !done ? `, ${timeText(time(s)!)}` : ''}{s.run ? ` · ${s.run.minutes} min ${s.run.style}` : s.minutes ? ` · ${s.minutes} min` : ''}</p>
          {#if s.adjusted}<p class="small"><Jargon text={s.adjusted} /></p>{/if}
          {#if s.note}<p class="small">{s.note}</p>{/if}
          {#if s.run?.instructions}<p class="small">{s.run.instructions}</p>{/if}
        </div>
        {#if s.kind === 'lift' && !done && !app.draft}<button class={s.date <= today ? 'primary' : 'quiet'} onclick={() => startPlanned(s)}>Start</button>{/if}
        {#if s.exercises?.length && !done}
          <details>
            <summary>{s.exercises.length} {s.exercises.length === 1 ? 'exercise' : 'exercises'}</summary>
            <dl>
              {#each s.exercises as x, i (i)}
                {@const n = next(x)}
                {@const m = muscleLabel(app.library, x)}
                <dt>{x.name}{#if x.targetRpe}<span class="muted small">{' '}· <Term term="RPE" /> {x.targetRpe}</span>{/if}</dt>
                <dd class="muted small">
                  {#if m}<span class="muscles">{m.main}{#if m.secondary}<br />Also: {m.secondary}{/if}</span><br />{/if}
                  {n.sets.filter((p) => !p.warmup).map((p) => (p.weightLb === null ? `${p.reps} reps` : setText(p))).join(', ')}
                  {#if n.why}<br />{n.why}{/if}
                </dd>
              {/each}
            </dl>
          </details>
        {/if}
      </div>
    {/each}
    {#if app.schedule.blocks.length}<a class="button quiet" href="#/week">See my week</a>{/if}
  </section>
{/if}

<a class="card status" href="#/training">
  <span><b>Training</b><br /><span class="muted small">Sets per muscle and weekly volume</span></span>
  <span class="accent">{STATUS[app.trainingStatus.status]?.[0] ?? ''} ›</span>
</a>

<section class="card">
  <h2>History</h2>
  {#each all.slice(0, shown) as w (w.id)}
    <a class="past" href="#/past/{w.id}">
      <span><b>{day(w.date)}{app.titleOf(w).by === 'none' ? '' : `: ${app.titleOf(w).text}`}</b> <span class="muted small">{minutes(w)} min · {totalVolume(w.exercises).toLocaleString()} lb</span></span>
      <span class="muted small names">{w.exercises.map((x) => x.name).join(', ')}</span>
    </a>
  {:else}
    <p class="muted">Finished workouts show up here.</p>
  {/each}
  {#if all.length > shown}<button class="quiet" onclick={() => (shown += 20)}>Show more</button>{/if}
</section>
<CoachBox from="workout" title="Request a change" sessions={about} placeholder="Move a workout, swap an exercise, change the plan…" />
<StatusChip />

<style>
  .session { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px; align-items: center; border-top: 1px solid var(--line); padding-top: 12px; overflow-wrap: anywhere; }
  .done { color: var(--good); }
  .warn { color: var(--warn); }
  details { grid-column: 1 / -1; }
  summary { color: var(--accent); min-height: 32px; font-size: 14px; }
  dl { margin: 0; display: grid; gap: 2px; }
  dd { margin: 0 0 8px; }
  .status { grid-template-columns: minmax(0, 1fr) auto; align-items: center; color: var(--ink); text-decoration: none; }
  .accent { color: var(--accent); }
  .past { display: grid; border-top: 1px solid var(--line); padding-top: 12px; color: var(--ink); text-decoration: none; grid-template-columns: minmax(0, 1fr); }
  .names { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
