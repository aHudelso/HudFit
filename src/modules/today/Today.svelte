<script lang="ts">
  import EveningCard from './EveningCard.svelte';
  import Fold from '../../app/Fold.svelte';
  import { setOpen } from '../../app/fold.svelte.ts';
  import Jargon from '../../app/Jargon.svelte';
  import Streaks from './Streaks.svelte';
  import MorningCard from './MorningCard.svelte';
  import StatusChip from '../../app/StatusChip.svelte';
  import DaySummary from '../nutrition/DaySummary.svelte';
  import DayItems from '../schedule/DayItems.svelte';
  import Insights from './Insights.svelte';
  import Yesterday from './Yesterday.svelte';
  import WeeklyCheckin from '../progress/WeeklyCheckin.svelte';
  import SummaryPopup from '../progress/SummaryPopup.svelte';
  import CoachBox from '../inbox/CoachBox.svelte';
  import BodyMap from '../workout/BodyMap.svelte';
  import { app, claudeLink } from '../../app/state.svelte.ts';
  import { PHASES } from '../../core/goals.ts';
  import { CARDIO } from '../../core/garmin.ts';
  import { STATUS } from '../../core/training.ts';
  import { itemsOn, tripOn } from '../../core/schedule.ts';
  import { ago, daysUntil, localDate } from '../../core/dates.ts';

  interface Note { id: string; createdAt: string; kind: string; text: string; showUntil?: string }

  const today = $derived(app.today);
  const heading = $derived(new Date(app.now).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }));
  const session = $derived(app.workoutPlan.sessions.find((s) => s.date === today));
  const items = $derived(itemsOn(today, app.schedule, app.calendar));
  const trip = $derived(tripOn(today, app.schedule, app.calendar));
  const hasWeek = $derived(app.schedule.blocks.length > 0 || app.calendar.events.length > 0);
  const notes = $derived(
    Object.keys(app.files)
      .filter((p) => p.startsWith('coach/notes/'))
      .map((p) => app.json<Note>(p))
      .filter((n): n is Note => !!n?.text && (!n.showUntil || n.showUntil >= today))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
  );
  /** Claude's morning and evening notes go in their own cards. */
  const noteFor = (kind: string) => notes.find((n) => n.kind === kind && localDate(new Date(n.createdAt)) === today)?.text;
  const messages = $derived(notes.filter((n) => n.kind !== 'morning' && n.kind !== 'evening').slice(0, 3));
  const tokenDays = $derived(app.conn?.tokenExpires ? daysUntil(app.conn.tokenExpires, today) : null);
  /** One word for the status row. The full picture is in This morning. */
  const recoveryWord = $derived(app.recovery.level && ({ good: 'Recovered', fair: 'Ease off', low: 'Take it easy' } as const)[app.recovery.level]);
  /** Opens This morning and scrolls to it. */
  function toMorning() {
    setOpen('morning', true);
    document.getElementById('fold-morning')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

</script>

<div class="top"><p class="muted">{heading}</p><StatusChip /></div>

{#if hasWeek}
  <a class="card food" href="#/week">
    <span class="week"><h2>Today's schedule</h2><span class="muted small">My week ›</span></span>
    {#if trip}<p class="small">✈️ {trip.note ?? 'Traveling'}</p>{/if}
    <DayItems {items} />
    {#if app.calendarWaiting}<p class="small waiting">{app.calendarWaiting === 1 ? '1 calendar change is' : `${app.calendarWaiting} calendar changes are`} waiting for your OK.</p>{/if}
  </a>
{/if}
{#if app.draft}
  <section class="card">
    <h2>Workout in progress</h2>
    <a class="button primary" href="#/log">Continue</a>
  </section>
{:else if session}
  <a class="card phase" href="#/workout">
    <span class="muted">Today's plan</span>
    <b>{session.title}{app.done(session) ? ' ✓' : ''}</b>
    {#if session.adjusted && !app.done(session)}<span class="small adjusted">{session.adjusted}</span>{/if}
  </a>
{/if}

<a class="card food" href="#/nutrition"><DaySummary date={today} link /></a>
<nav class="card status" aria-label="Your status">
  <a href="#/goals"><span class="muted small">Phase</span><b>{app.goals.phase ? PHASES[app.goals.phase] : 'Not set'}</b></a>
  {#if app.trainingStatus.status !== 'not-enough-data' && STATUS[app.trainingStatus.status]}
    <a href="#/training"><span class="muted small">Training</span><b>{STATUS[app.trainingStatus.status][0]}</b></a>
  {/if}
  {#if app.cardio.status !== 'not-enough-data' || app.cardio.vo2max}
    <a href="#/training"><span class="muted small">Cardio</span><b>{app.cardio.status !== 'not-enough-data' ? CARDIO[app.cardio.status][0] : `VO2 max ${app.cardio.vo2max}`}</b></a>
  {/if}
  {#if recoveryWord}
    <button type="button" onclick={toMorning} aria-label="Recovery: {recoveryWord}. Show This morning"><span class="muted small">Recovery</span><b>{recoveryWord}</b></button>
  {/if}
</nav>

<WeeklyCheckin />
<MorningCard note={noteFor('morning')} />
<EveningCard note={noteFor('evening')} />
<Insights />
<Streaks />
{#if app.workouts.length}
  <a class="card food" href="#/training">
    <span class="week"><h2>Muscle recovery</h2><span class="muted small">Training ›</span></span>
    <BodyMap compact />
  </a>
{/if}

{#if app.problem}
  <div class="card warn">
    <p>{app.problem}</p>
    <p class="muted">Your logs are safe on this phone.</p>
    <a class="button quiet" href="#/settings">Open Settings</a>
  </div>
{/if}
{#if tokenDays !== null && tokenDays <= 14}
  <div class="card warn">
    <p>Your GitHub token {tokenDays < 0 ? 'has expired' : tokenDays === 0 ? 'expires today' : `expires in ${tokenDays} ${tokenDays === 1 ? 'day' : 'days'}`}. Make a new one, then reconnect.</p>
    <a class="button quiet" href="#/setup">Reconnect</a>
  </div>
{/if}

{#if !app.entries('update').length && !app.handledUpdates.size}
  <section class="card">
    <h2>Help {app.assistant} get to know you</h2>
    <p class="muted">A short questionnaire, so your plans fit your life. Skip anything you like.</p>
    <a class="button primary" href="#/questionnaire">Start</a>
  </section>
{:else if app.questions.length}
  <section class="card">
    <h2>{app.assistant} has {app.questions.length === 1 ? 'a question' : `${app.questions.length} questions`}</h2>
    <p>{app.questions[0].text}</p>
    <a class="button quiet" href="#/about">Answer</a>
  </section>
{/if}

{#snippet fromClaude()}
  {#each messages as n (n.id)}
    <div>
      <p class="note"><Jargon text={n.text} /></p>
      <p class="muted small">{ago(n.createdAt, app.now)}</p>
    </div>
  {:else}
    <p class="muted">No messages yet. Send {app.assistant} something, then sync.</p>
  {/each}
{/snippet}
{#if messages.length}
  <Fold id="claude" title="Recommendations" summary={`${ago(messages[0].createdAt, app.now)}: ${messages[0].text}`}>{@render fromClaude()}</Fold>
{:else}
  <section class="card">
    <h2>Recommendations</h2>
    {@render fromClaude()}
  </section>
{/if}

<CoachBox from="today" placeholder="How you're doing, a question, something to change today…" />

<section class="card">
  <h2>Sync with {app.assistant}</h2>
  <p class="muted">Opens the Claude app with the command ready. Send it there, then come back.</p>
  {#if app.pending}
    <button class="primary" onclick={() => app.sync()} disabled={app.busy}>{app.busy ? 'Uploading…' : 'Upload first'}</button>
  {:else}
    <a class="button primary" href={claudeLink('/sync')} target="_blank" rel="noopener">Sync</a>
    {#if !app.kitOutdated}<a class="button quiet" href={claudeLink('/plan-session')} target="_blank" rel="noopener">Start a planning session</a>{/if}
  {/if}
</section>

<Yesterday />
<SummaryPopup />

<style>
  .top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px 12px; }
  .status { grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); align-items: start; }
  .status a, .status button { display: grid; align-content: start; justify-items: start; min-height: 44px; color: var(--ink); text-decoration: none; overflow-wrap: anywhere; }
  .status button { background: none; border-radius: 0; padding: 0; font: inherit; font-weight: 400; text-align: left; }
  .phase { display: flex; flex-wrap: wrap; justify-content: space-between; color: var(--ink); text-decoration: none; }
  .adjusted { flex-basis: 100%; overflow-wrap: anywhere; }
  .week { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
  .waiting { color: var(--accent); }
  .food { color: var(--ink); text-decoration: none; }
  .note { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
