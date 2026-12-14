<script lang="ts">
  import CheckIn from './CheckIn.svelte';
  import Fold from '../../app/Fold.svelte';
  import Jargon from '../../app/Jargon.svelte';
  import Tiles from './Tiles.svelte';
  import { app, claudeLink } from '../../app/state.svelte.ts';
  import { hoursText, RECOVERY } from '../../core/garmin.ts';

  let { note }: { note?: string } = $props();
  const day = $derived(app.garminToday);
  const ready = $derived(!!(day?.sleep?.score || day?.sleep?.minutes || day?.hrv?.status));
  const hour = $derived(new Date(app.now).getHours());
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  const tiles = $derived([
    day?.sleep?.minutes ? { label: 'Sleep', term: day.sleep.score ? 'Sleep score' : undefined, value: hoursText(day.sleep.minutes), about: day.sleep.score ? `Score ${day.sleep.score}` : undefined }
      : day?.sleep?.score ? { label: 'Sleep score', term: 'Sleep score', value: String(day.sleep.score) } : null,
    day?.hrv?.status || day?.hrv?.lastNightMs ? { label: 'HRV', term: 'HRV', value: day.hrv.status ? cap(day.hrv.status) : `${day.hrv.lastNightMs} ms`, about: day.hrv.status && day.hrv.lastNightMs ? `${day.hrv.lastNightMs} ms last night` : undefined } : null,
    day?.bodyBattery?.atWake !== undefined ? { label: 'Body Battery', term: 'Body Battery', value: String(day.bodyBattery.atWake), about: 'When you woke up' } : null,
    day?.restingHr ? { label: 'Resting heart rate', term: 'RHR', value: String(day.restingHr), about: 'Beats per minute' } : null,
  ]);
  /** What the card says when it's folded down. */
  const summary = $derived([
    app.recovery.level ? `Recovery: ${RECOVERY[app.recovery.level][0]}` : '',
    day?.sleep?.minutes ? `${hoursText(day.sleep.minutes)} sleep` : day?.sleep?.score ? `Sleep score ${day.sleep.score}` : '',
    !app.recovery.level && day?.hrv?.status ? `HRV ${day.hrv.status}` : '',
  ].filter(Boolean).join(' · '));
</script>

{#if ready}
  <Fold id="morning" title="This morning" {summary} start={false}>
    <Tiles {tiles} />
    {#if app.recovery.level}
      {@const [label, about] = RECOVERY[app.recovery.level]}
      <p><b>Recovery: {label}.</b> {about}{#if app.recovery.reasons.length}<br /><span class="muted small">{app.recovery.reasons.join(' ')}</span>{/if}</p>
    {/if}
    {#if note}<p class="note"><Jargon text={note} /></p>{/if}
    <CheckIn when="morning" />
  </Fold>
{:else if hour >= 4 && hour < 14}
  <section class="card">
    <h2>Good morning</h2>
    {#if app.kitOutdated}
      <p class="muted">To bring in your Garmin data, first tap <b>New Claude instructions</b> at the top of the screen.</p>
    {:else}
      {#if app.garminStatus?.error}<p class="warn">Last time, Garmin didn't work: {app.garminStatus.error}</p>{/if}
      <p class="muted">Open Garmin Connect so your watch syncs. Then send {app.assistant} the morning sync to see how you slept.</p>
      {#if app.pending}
        <button class="primary" onclick={() => app.sync()} disabled={app.busy}>{app.busy ? 'Uploading…' : 'Upload first'}</button>
      {:else}
        <a class="button primary" href={claudeLink('/morning')} target="_blank" rel="noopener">Morning sync</a>
      {/if}
    {/if}
    <CheckIn when="morning" numbers />
  </section>
{/if}

<style>
  .warn { color: var(--warn); overflow-wrap: anywhere; }
  .note { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
