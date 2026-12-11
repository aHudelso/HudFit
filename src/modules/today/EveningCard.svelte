<script lang="ts">
  import CheckIn from './CheckIn.svelte';
  import Fold from '../../app/Fold.svelte';
  import Jargon from '../../app/Jargon.svelte';
  import Tiles from './Tiles.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { localDate } from '../../core/dates.ts';

  let { note }: { note?: string } = $props();
  const run = $derived(app.json<{ runs?: { evening?: { lastRunAt: string; ok: boolean; message?: string } } }>('sync-state.json')?.runs?.evening);
  const ran = $derived(!!run && localDate(new Date(run.lastRunAt)) === app.today);
  const day = $derived(ran ? app.garmin.find((d) => d.date === app.today) : undefined);
  const battery = $derived(day?.bodyBattery);
  const tiles = $derived([
    day?.steps !== undefined ? { label: 'Steps', value: day.steps.toLocaleString() } : null,
    day?.intensityMinutes !== undefined ? { label: 'Intensity minutes', term: 'Intensity minutes', value: String(day.intensityMinutes) } : null,
    day?.stressAvg !== undefined ? { label: 'Average stress', term: 'Stress', value: String(day.stressAvg), about: 'Out of 100' } : null,
    battery?.high !== undefined && battery.low !== undefined ? { label: 'Body Battery', term: 'Body Battery', value: `${battery.low}–${battery.high}`, about: 'Lowest to highest' } : null,
  ]);
  const said = $derived(app.checkins.some((c) => c.date === app.today && c.when === 'evening' && c.text));
  /** It folds down once there's something in it. */
  const content = $derived(!!day || !!note || said);
  const summary = $derived([
    day?.steps !== undefined ? `${day.steps.toLocaleString()} steps` : '',
    day?.stressAvg !== undefined ? `stress ${day.stressAvg}` : '',
    day?.intensityMinutes !== undefined ? `${day.intensityMinutes} intensity min` : '',
  ].filter(Boolean).join(' · ') || (note ? 'A note from Claude' : 'Your check-in'));
</script>

{#snippet body()}
  {#if day}<Tiles {tiles} />{/if}
  {#if ran && run && !run.ok}<p class="warn">{run.message ?? "Claude couldn't get today's Garmin data."}</p>{/if}
  {#if note}<p class="note"><Jargon text={note} /></p>{/if}
  {#if !ran}<p class="muted">Today's Garmin numbers appear after the evening update.</p>{/if}
  <CheckIn when="evening" />
{/snippet}

{#if content}
  <Fold id="evening" title="This evening" {summary}>{@render body()}</Fold>
{:else if ran || new Date(app.now).getHours() >= 20}
  <section class="card">
    <h2>This evening</h2>
    {@render body()}
  </section>
{/if}

<style>
  .warn { color: var(--warn); overflow-wrap: anywhere; }
  .note { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
