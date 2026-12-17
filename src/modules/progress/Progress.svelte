<script lang="ts">
  import Term from '../../app/Term.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { weightTrend, type Weighin } from '../../core/nutrition.ts';
  import { liftSeries, lifts, muscleWeeks, summaries, trainedMuscles, weightSeries } from '../../core/progress.ts';
  import { WEEKLY_SETS, weeks } from '../../core/training.ts';
  import { minutes, totalVolume } from '../../core/workout.ts';
  import CoachBox from '../inbox/CoachBox.svelte';
  import Chart from './Chart.svelte';
  import WeekSummary from './WeekSummary.svelte';
  import WeeklyCheckin from './WeeklyCheckin.svelte';

  const today = $derived(app.today);
  const all = $derived(app.workouts);

  // Claude's weekly summaries
  const weekly = $derived(summaries(Object.fromEntries(Object.keys(app.files).filter((p) => p.startsWith('coach/weekly/')).map((p) => [p, app.json(p)]))));

  // Training volume, week by week
  const MEASURES = { volumeLb: ['Volume', 'lb'], sets: ['Hard sets', ''], workouts: ['Workouts', ''] } as const;
  let measure = $state<keyof typeof MEASURES>('volumeLb');
  const blocks = $derived(weeks(all, today, 12).reverse());
  const firstBlock = $derived(blocks.findIndex((w) => w.workouts > 0));
  const volume = $derived(firstBlock < 0 ? [] : blocks.slice(firstBlock).map((w) => ({ date: w.to, value: w[measure] })));

  // Sets per muscle, last 4 weeks
  const muscleTable = $derived(muscleWeeks(all, app.library, today, 4));
  const muscles = $derived(trainedMuscles(muscleTable));
  const COLS = ['This week', '1 wk ago', '2 wk ago', '3 wk ago'];
  const cap = (m: string) => m[0].toUpperCase() + m.slice(1);
  const band = (n: number) => (n < WEEKLY_SETS.min ? 'low' : n > WEEKLY_SETS.max ? 'high' : 'ok');

  // Strength per lift
  const liftList = $derived(lifts(all, app.library));
  let lift = $state('');
  const chosen = $derived(liftList.find((l) => l.key === lift) ?? liftList[0]);
  const strength = $derived(chosen ? liftSeries(all, app.library, chosen.key) : []);

  // Body weight
  const RANGES = [[30, '30 days'], [90, '90 days'], [365, 'Year']] as const;
  let days = $state<number>(90);
  const weighins = $derived(app.entries('weighin') as Weighin[]);
  const weight = $derived(weightSeries(weighins, today, days));
  const trend = $derived(weightTrend(weighins, today));

  // Every workout
  let shown = $state(8);
  const title = (id?: string) => app.workoutPlan.sessions.find((s) => s.id === id)?.title ?? 'Workout';
  const day = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
</script>

<WeeklyCheckin />

{#if weekly.length}
  <section class="card">
    <h2>Latest weekly summary</h2>
    <p><b>{weekly[0].headline}</b></p>
    <WeekSummary summary={weekly[0]} />
    {#if weekly.length > 1}
      <details>
        <summary>Earlier weeks</summary>
        {#each weekly.slice(1) as w (w.week)}
          <div class="earlier"><p><b>{w.headline}</b></p><WeekSummary summary={w} /></div>
        {/each}
      </details>
    {/if}
  </section>
{:else}
  <section class="card">
    <h2>Weekly summary</h2>
    <p class="muted">After your first full week of workouts, a short check-in appears on Thursday. {app.assistant} writes a summary of your week at the next sync, even if you skip it.</p>
  </section>
{/if}

{#if !all.length}
  <p class="card muted">Your charts appear here once you've logged a workout.</p>
{:else}
  <section class="card">
    <h2>Training volume</h2>
    <div class="tabs" role="group" aria-label="Measure">
      {#each Object.entries(MEASURES) as [k, [name]] (k)}
        <button class="tag" class:on={measure === k} aria-pressed={measure === k} onclick={() => (measure = k as typeof measure)}>{name}</button>
      {/each}
    </div>
    <Chart kind="bar" points={volume} unit={MEASURES[measure][1]} label="{MEASURES[measure][0]} each week" />
    <p class="muted small">Each bar is 7 days, ending on the date shown. Tap a bar to see it. <Term term="Volume" /> is weight × reps, without warm-ups.</p>
  </section>

  <section class="card">
    <h2>Sets per muscle</h2>
    {#if muscles.length}
      <div class="scroll">
        <table>
          <thead><tr><th scope="col">Muscle</th>{#each COLS as c (c)}<th scope="col">{c}</th>{/each}</tr></thead>
          <tbody>
            {#each muscles as m (m)}
              <tr>
                <th scope="row">{cap(m)}</th>
                {#each muscleTable as w, i (i)}<td class={i === 0 ? '' : band(w.sets[m])}>{w.sets[m] ? Math.round(w.sets[m] * 10) / 10 : '–'}</td>{/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="muted small"><Term term="Hard set" text="Hard sets" /> in each 7 days. A muscle that only assists counts as half. Most people grow best on {WEEKLY_SETS.min}–{WEEKLY_SETS.max} a week: <span class="low">below</span>, <span class="ok">in range</span>, <span class="high">above</span>. This week is still going, so it isn't colored.</p>
    {:else}
      <p class="muted">Your exercises aren't matched to muscles yet. {app.assistant} adds them at the next sync.</p>
    {/if}
  </section>

  {#if liftList.length}
    <section class="card">
      <h2>Strength</h2>
      <label>Exercise
        <select bind:value={lift}>
          {#each liftList as l (l.key)}<option value={l.key}>{l.name}</option>{/each}
        </select>
      </label>
      <Chart points={strength} unit="lb" label="Estimated one-rep max for {chosen?.name}" />
      <p class="muted small">Estimated <Term term="1RM" /> at each workout: the most you could probably lift once.</p>
      {#if chosen}<a class="button quiet" href="#/exercise/{encodeURIComponent(chosen.key)}">Every set of {chosen.name}</a>{/if}
    </section>
  {/if}
{/if}

<section class="card">
  <h2>Body weight</h2>
  <div class="tabs" role="group" aria-label="Time range">
    {#each RANGES as [d, name] (d)}
      <button class="tag" class:on={days === d} aria-pressed={days === d} onclick={() => (days = d)}>{name}</button>
    {/each}
  </div>
  {#if weight.readings.length}
    <Chart points={weight.readings} line={weight.average} lineLabel="7-day average" unit="lb" label="Body weight over {days} days" />
    <p class="muted small">Dots are weigh-ins. The line is the 7-day average, which matters more than any one day.
      {#if trend?.perWeekLb !== null && trend?.perWeekLb !== undefined}Lately: {trend.perWeekLb > 0 ? '+' : ''}{trend.perWeekLb} lb a week.{/if}</p>
  {:else}
    <p class="muted">No weigh-ins in this time. Add one on the Nutrition tab.</p>
  {/if}
</section>

{#if all.length}
  <section class="card">
    <h2>Every workout</h2>
    <ul class="list">
      {#each all.slice(0, shown) as w (w.id)}
        <li><a href="#/past/{w.id}"><span>{title(w.plannedSessionId)}</span><span class="muted small">{day(w.date)} · {minutes(w)} min · {totalVolume(w.exercises).toLocaleString()} lb</span></a></li>
      {/each}
    </ul>
    {#if all.length > shown}<button class="quiet" onclick={() => (shown += 20)}>Show more</button>{/if}
  </section>
{/if}

<CoachBox from="progress" placeholder="A question about your progress…" />

<style>
  .tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
  .tag { background: transparent; border: 1px solid var(--line); color: var(--muted); border-radius: 99px; padding: 0 14px; font-weight: 500; min-height: 36px; }
  .tag.on { background: var(--accent-soft); border-color: var(--accent); color: var(--ink); }
  .scroll { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums; }
  th, td { padding: 6px 4px; text-align: right; border-bottom: 1px solid var(--line); white-space: nowrap; }
  th[scope='row'], thead th:first-child { text-align: left; }
  thead th { font-weight: 500; color: var(--muted); font-size: 13px; white-space: normal; vertical-align: bottom; }
  tbody th { font-weight: 500; }
  .low { color: var(--warn); }
  .ok { color: var(--good); }
  .high { color: var(--accent); }
  details { margin-top: 12px; }
  summary { color: var(--accent); cursor: pointer; }
  .earlier { border-top: 1px solid var(--line); margin-top: 12px; padding-top: 4px; }
  .list { list-style: none; padding: 0; margin: 0 0 8px; }
  .list a { display: flex; flex-direction: column; padding: 10px 0; border-bottom: 1px solid var(--line); color: var(--ink); text-decoration: none; }
</style>
