<script lang="ts">
  import DayItems from './DayItems.svelte';
  import { app, claudeLink } from '../../app/state.svelte.ts';
  import { ago, localDate, timeText } from '../../core/dates.ts';
  import { itemsOn, tripOn, type Block } from '../../core/schedule.ts';

  const days = $derived(Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${app.today}T12:00`);
    d.setDate(d.getDate() + i);
    const date = localDate(d);
    return { date, name: i === 0 ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'long' }), about: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), items: itemsOn(date, app.schedule, app.calendar), trip: tripOn(date, app.schedule, app.calendar) };
  }));
  const changes = $derived(app.calendarChanges);
  const day = (b: Block) => new Date(`${b.date}T12:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const when = (b: Block) => `${day(b)}${b.start ? `, ${timeText(b.start)}` : ''}`;
  /** Includes when this schedule was made, so Claude can tell if the phone's copy is out of date. */
  const command = $derived(`/calendar${app.schedule.updatedAt ? ` ${app.schedule.updatedAt}` : ''}`);
  const groups = $derived([['Add', changes.add], ['Change', changes.move], ['Remove', changes.remove]] as const);
</script>

{#if app.calendarWaiting}
  <section class="card">
    <h2>Update your calendar?</h2>
    {#each groups as [label, blocks] (label)}
      {#if blocks.length}
        <div>
          <p class="muted small">{label}</p>
          <ul>{#each blocks as b, i (i)}<li>{b.title} <span class="muted small">{when(b)}</span></li>{/each}</ul>
        </div>
      {/if}
    {/each}
    {#if app.kitOutdated}
      <p class="muted">First, tap <b>New Claude instructions</b> at the top of the screen.</p>
    {:else if app.calendarStatus?.lastOkAt}
      <p class="muted small">Opens the Claude app with the command ready. Sending it is your OK to change your HudFit calendar.</p>
      <a class="button primary" href={claudeLink(command)} target="_blank" rel="noopener">Update my calendar</a>
    {:else}
      <p class="muted">To get reminders on your phone, connect Google Calendar in the Claude app. <a href="#/help">Help</a> explains how.</p>
    {/if}
  </section>
{/if}
{#if app.calendarStatus?.error}<p class="card warn">Last time, Google Calendar didn't work: {app.calendarStatus.error}</p>{/if}

{#each days as d (d.date)}
  <section class="card">
    <div class="top"><h2>{d.name}</h2><span class="muted small">{d.about}</span></div>
    {#if d.trip}<p class="small trip">✈️ {d.trip.note ?? 'Traveling'}</p>{/if}
    <DayItems items={d.items} />
  </section>
{/each}

<section class="card">
  <p class="muted small">Blue items are from HudFit. {app.calendar.pulledAt ? `Your calendar was last read ${ago(app.calendar.pulledAt, app.now)}.` : `${app.assistant} plans your week when you sync.`}</p>
  <a class="button quiet" href="#/inbox">Ask {app.assistant} for a change</a>
</section>

<style>
  .top { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
  .trip { overflow-wrap: anywhere; }
  li { overflow-wrap: anywhere; }
</style>
