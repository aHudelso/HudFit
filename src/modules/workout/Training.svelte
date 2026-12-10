<script lang="ts">
  import { app } from '../../app/state.svelte.ts';
  import { ago, localDate } from '../../core/dates.ts';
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
  const day = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
</script>

<section class="card">
  <h2>{label[0]}</h2>
  <p>{status.reason ?? label[1]}</p>
  {#if status.reason && status.status !== 'not-enough-data'}<p class="muted small">{label[0]} means: {label[1]}</p>{/if}
  {#if status.deloadSuggested}<p class="warn">Claude suggests a lighter week.</p>{/if}
  {#if status.updatedAt}<p class="muted small">From Claude, {ago(status.updatedAt, app.now)}</p>{/if}
</section>

<section class="card">
  <h2>Hard sets per muscle</h2>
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
  <p class="muted small"><span class="key" aria-hidden="true"></span>Shaded: {aim.min}–{aim.max} sets, the range for building muscle. Muscles you aren't focusing on can be lower. Sets below RPE 7 don't count.</p>
  {#if muscles.unmatched.length}<p class="muted small">Not counted until Claude learns {muscles.unmatched.length === 1 ? 'it' : 'them'} at a sync: {muscles.unmatched.join(', ')}</p>{/if}
</section>

<section class="card">
  <h2>Last 4 weeks</h2>
  <table>
    <thead><tr><th scope="col">Week</th><th scope="col">Workouts</th><th scope="col">Volume</th></tr></thead>
    <tbody>
      {#each recent as w (w.to)}
        <tr><th scope="row">{day(w.from)} – {day(w.to)}</th><td>{w.workouts}</td><td>{w.volumeLb.toLocaleString()} lb</td></tr>
      {/each}
    </tbody>
  </table>
</section>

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
