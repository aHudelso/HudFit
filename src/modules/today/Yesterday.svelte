<script lang="ts">
  import Jargon from '../../app/Jargon.svelte';
  import Tiles from './Tiles.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { localDate } from '../../core/dates.ts';
  import { macroText } from '../../core/food.ts';
  import { addDays, hoursText } from '../../core/garmin.ts';
  import { minutes, totalVolume } from '../../core/workout.ts';
  import { nutritionDay } from '../nutrition/day.svelte.ts';

  /** Everything from yesterday, in a pop-up that opens from the bottom of Today. */
  let sheet = $state<HTMLDialogElement>();
  let open = $state(false);
  const date = $derived(addDays(app.today, -1));
  const heading = $derived(new Date(`${date}T12:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }));

  const workouts = $derived(app.workouts.filter((w) => w.date === date));
  const title = (id?: string) => app.workoutPlan.sessions.find((s) => s.id === id)?.title ?? 'Workout';
  const garmin = $derived(app.garmin.find((d) => d.date === date));
  const others = $derived((garmin?.activities ?? []).filter((a) => !/strength/.test(a.type)));
  const food = $derived(open ? nutritionDay(date) : null);
  const weighin = $derived((app.entries('weighin') as { date: string; weightLb?: number }[]).find((w) => w.date === date && w.weightLb));
  const evening = $derived(app.checkins.find((c) => c.date === date && c.when === 'evening' && c.text)?.text);
  const note = $derived.by(() => {
    if (!open) return undefined;
    return Object.keys(app.files).filter((p) => p.startsWith('coach/notes/'))
      .map((p) => app.json<{ kind?: string; createdAt?: string; text?: string }>(p))
      .filter((n) => n?.kind === 'evening' && n.text && n.createdAt && localDate(new Date(n.createdAt)) === date)
      .sort((a, b) => Date.parse(b!.createdAt!) - Date.parse(a!.createdAt!))[0]?.text;
  });
  const battery = $derived(garmin?.bodyBattery);
  const tiles = $derived([
    garmin?.sleep?.minutes !== undefined ? { label: 'Sleep', value: hoursText(garmin.sleep.minutes), about: 'The night before' } : null,
    garmin?.sleep?.score !== undefined ? { label: 'Sleep score', term: 'Sleep score', value: String(garmin.sleep.score) } : null,
    garmin?.hrv?.lastNightMs !== undefined ? { label: 'HRV', term: 'HRV', value: `${garmin.hrv.lastNightMs} ms`, about: garmin.hrv.status?.toLowerCase() } : null,
    garmin?.restingHr !== undefined ? { label: 'Resting heart rate', value: `${garmin.restingHr} bpm` } : null,
    battery?.high !== undefined && battery.low !== undefined ? { label: 'Body Battery', term: 'Body Battery', value: `${battery.low}–${battery.high}`, about: 'Lowest to highest' } : null,
    garmin?.steps !== undefined ? { label: 'Steps', value: garmin.steps.toLocaleString() } : null,
    garmin?.stressAvg !== undefined ? { label: 'Average stress', term: 'Stress', value: String(garmin.stressAvg) } : null,
    garmin?.intensityMinutes !== undefined ? { label: 'Intensity minutes', term: 'Intensity minutes', value: String(garmin.intensityMinutes) } : null,
  ]);
  const nothing = $derived(!workouts.length && !others.length && !food?.meals.length && !garmin && !weighin && !evening && !note);

  function show() {
    open = true;
    sheet?.showModal();
  }
</script>

<button class="quiet" onclick={show}>Show summary</button>
<p class="muted small center">Everything from yesterday</p>

<dialog bind:this={sheet} aria-labelledby="yesterday-title" onclose={() => (open = false)}>
  {#if open}
    <div class="body">
      <h2 id="yesterday-title">Yesterday</h2>
      <p class="muted">{heading}</p>

      {#if nothing}<p>Nothing was logged or synced yesterday.</p>{/if}

      {#if workouts.length || others.length}
        <h3>Workouts</h3>
        <ul>
          {#each workouts as w (w.id)}
            <li><a href="#/past/{w.id}" onclick={() => sheet?.close()}>{title(w.plannedSessionId)}</a> <span class="muted small">{minutes(w)} min · {w.exercises.length} {w.exercises.length === 1 ? 'exercise' : 'exercises'} · {totalVolume(w.exercises).toLocaleString()} lb</span></li>
          {/each}
          {#each others as a (a.id)}
            <li>{a.type.replace(/_/g, ' ')} <span class="muted small">{[a.minutes ? `${a.minutes} min` : '', a.distanceMi ? `${a.distanceMi} mi` : '', a.avgHr ? `avg ${a.avgHr} bpm` : ''].filter(Boolean).join(' · ')}</span></li>
          {/each}
        </ul>
      {/if}

      {#if food?.meals.length}
        <h3>Food</h3>
        <p><b>{macroText(food.totals.total)}</b></p>
        {#if food.target}<p class="muted small">Target: {macroText(food.target)}</p>{/if}
        {#if food.totals.pending}<p class="muted small">{food.totals.pending} {food.totals.pending === 1 ? 'meal isn\'t' : 'meals aren\'t'} counted yet.</p>{/if}
      {/if}

      {#if weighin}<h3>Weight</h3><p><b>{weighin.weightLb} lb</b></p>{/if}

      {#if garmin}
        <h3>Garmin</h3>
        <Tiles {tiles} />
      {/if}

      {#if note || evening}
        <h3>Evening</h3>
        {#if note}<p class="note"><Jargon text={note} /></p>{/if}
        {#if evening}<p class="note"><span class="muted small">You wrote:</span><br />{evening}</p>{/if}
      {/if}
    </div>
    <button class="close" onclick={() => sheet?.close()}>Close</button>
  {/if}
</dialog>

<style>
  .center { text-align: center; margin-top: -4px; }
  dialog { width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: calc(env(safe-area-inset-top) + 16px) 16px calc(env(safe-area-inset-bottom) + 12px); border: 0; background: var(--bg); color: var(--ink); display: none; }
  dialog[open] { display: grid; grid-template-rows: minmax(0, 1fr) auto; gap: 12px; }
  .body { overflow-y: auto; max-width: 600px; width: 100%; margin: 0 auto; }
  h2 { margin-bottom: 0; }
  h3 { margin: 20px 0 8px; font-size: 17px; }
  ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
  li { overflow-wrap: anywhere; }
  li::first-letter { text-transform: uppercase; }
  .note { white-space: pre-wrap; overflow-wrap: anywhere; }
  .close { width: 100%; max-width: 600px; margin: 0 auto; }
</style>
