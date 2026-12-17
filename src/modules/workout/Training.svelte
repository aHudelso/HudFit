<script lang="ts">
  import Jargon from '../../app/Jargon.svelte';
  import Term from '../../app/Term.svelte';
  import BodyMap from './BodyMap.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { ago, localDate } from '../../core/dates.ts';
  import { CARDIO, hoursText } from '../../core/garmin.ts';
  import { MUSCLES, muscleSets, STATUS, WEEKLY_SETS, weeks, within } from '../../core/training.ts';

  let days = $state(7);
  const today = $derived(localDate(new Date(app.now)));
  const status = $derived(app.trainingStatus);
  const label = $derived(STATUS[status.status] ?? STATUS['not-enough-data']);
  const muscles = $derived(muscleSets(within(app.workouts, today, days), app.library));
  const aim = $derived({ min: (WEEKLY_SETS.min * days) / 7, max: (WEEKLY_SETS.max * days) / 7 });
  const scale = $derived(Math.max(aim.max * 1.1, ...Object.values(muscles.sets)));
  const pct = (n: number) => `${(n / scale) * 100}%`;
  const recent = $derived(weeks(app.workouts, today, 4));
  const cardio = $derived(app.cardio);
  const activity = (type: string) => { const s = type.replaceAll('_', ' '); return s[0].toUpperCase() + s.slice(1); };
  const day = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
</script>

<section class="card">
  <h2>{label[0]}</h2>
  <p><Jargon text={status.reason ?? label[1]} /></p>
  {#if status.reason && status.status !== 'not-enough-data'}<p class="muted small">{label[0]} means: {label[1]}</p>{/if}
  {#if status.deloadSuggested}<p class="warn">{app.assistant} suggests a lighter week (<Term term="Deload" text="deload" />).</p>{/if}
  {#if status.updatedAt}<p class="muted small">Updated {ago(status.updatedAt, app.now)}</p>{/if}
</section>

<section class="card">
  <h2><Term term="Hard set" text="Hard sets" /> per muscle</h2>
  <div class="toggle">
    {#each [7, 14] as n (n)}<button class:on={days === n} aria-pressed={days === n} onclick={() => (days = n)}>{n} days</button>{/each}
  </div>
  <ul>
    {#each MUSCLES as m (m)}
      {@const n = muscles.sets[m]}
      <li>
        <span>{m[0].toUpperCase() + m.slice(1)}</span>
        <span class="track" aria-hidden="true">
          <span class="band" style:left={pct(aim.min)} style:width={pct(aim.max - aim.min)}></span>
          {#if n}<span class="bar" style:width={pct(n)}></span>{/if}
        </span>
        <span class="n">{n}</span>
      </li>
    {/each}
  </ul>
  <p class="muted small"><span class="key" aria-hidden="true"></span>Shaded: {aim.min}–{aim.max} sets, the range for building muscle. Muscles you aren't focusing on can be lower. Sets below <Term term="RPE" /> 7 don't count.</p>
  {#if muscles.unmatched.length}<p class="muted small">Not counted until {app.assistant} learns {muscles.unmatched.length === 1 ? 'it' : 'them'} at a sync: {muscles.unmatched.join(', ')}</p>{/if}
</section>

<section class="card">
  <h2>Muscle recovery</h2>
  <BodyMap />
  <p class="muted small">HudFit's estimate from your sets and <Term term="RPE" /> over the last week. More hard work takes longer to recover from, and each muscle has its own pace, which learns from what you tell it. How you feel matters too.</p>
</section>

<section class="card">
  <h2>Last 4 weeks</h2>
  <table>
    <thead><tr><th scope="col">Week</th><th scope="col">Workouts</th><th scope="col"><Term term="Volume" /></th></tr></thead>
    <tbody>
      {#each recent as w (w.to)}
        <tr><th scope="row">{day(w.from)} – {day(w.to)}</th><td>{w.workouts}</td><td>{w.volumeLb.toLocaleString()} lb</td></tr>
      {/each}
    </tbody>
  </table>
</section>

{#if app.garmin.length}
  <section class="card">
    <h2>Cardio: {CARDIO[cardio.status][0].toLowerCase()}</h2>
    <p>{CARDIO[cardio.status][1]}</p>
    {#if cardio.vo2max}<p><span class="muted"><Term term="VO2 max" />:</span> <b>{cardio.vo2max}</b>{#if cardio.vo2maxChange}<span class="muted small">{' '}({cardio.vo2maxChange > 0 ? '+' : ''}{cardio.vo2maxChange} in the last 4 weeks)</span>{/if}</p>{/if}
    {#if cardio.activities.length}
      <p><span class="muted">Last 7 days:</span> <b>{hoursText(cardio.minutesLast7Days)}</b><span class="muted small">{' '}(usual week: {hoursText(cardio.minutesUsualWeek)})</span></p>
      <table>
        <thead><tr><th scope="col">Activity</th><th scope="col">Time</th><th scope="col">Distance</th></tr></thead>
        <tbody>
          {#each cardio.activities.slice(0, 5) as a, i (i)}
            <tr><th scope="row">{day(a.date)}<br /><span class="small">{activity(a.type)}</span></th><td>{a.minutes ? `${a.minutes} min` : '–'}</td><td>{a.distanceMi ? `${a.distanceMi} mi` : '–'}</td></tr>
          {/each}
        </tbody>
      </table>
    {/if}
    <p class="muted small">HudFit's own estimate, from your Garmin data.</p>
  </section>
{/if}

<style>
  .warn { color: var(--warn); }
  .toggle { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .toggle button { background: var(--bg); color: var(--muted); }
  .toggle button.on { background: var(--accent-soft); color: var(--ink); }
  ul { list-style: none; padding: 0; display: grid; gap: 10px; }
  li { display: grid; grid-template-columns: 92px minmax(0, 1fr) 36px; gap: 10px; align-items: center; }
  .track { position: relative; height: 16px; background: var(--bg); border-radius: 4px; overflow: hidden; }
  .band { position: absolute; top: 0; bottom: 0; background: var(--line); }
  .bar { position: absolute; left: 0; top: 4px; bottom: 4px; background: var(--accent); border-radius: 0 4px 4px 0; }
  .n { text-align: right; font-variant-numeric: tabular-nums; }
  .key { display: inline-block; width: 12px; height: 12px; border-radius: 3px; background: var(--line); margin-right: 6px; vertical-align: -1px; }
  table { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums; }
  th { text-align: left; font-weight: 400; color: var(--muted); padding: 6px 0; }
  td, thead th:not(:first-child) { text-align: right; }
  tbody tr { border-top: 1px solid var(--line); }
</style>
