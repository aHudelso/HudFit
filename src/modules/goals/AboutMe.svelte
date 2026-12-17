<script lang="ts">
  import Markdown from '../../app/Markdown.svelte';
  import StatusChip from '../../app/StatusChip.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { ago } from '../../core/dates.ts';
  import GoalTabs from './GoalTabs.svelte';
  import CoachBox from '../inbox/CoachBox.svelte';

  const DRAFT = 'hudfit-update-draft';
  const bio = $derived((app.files['profile/about-me.md'] ?? '').replace(/^# .*\n+/, '').trim());
  const updates = $derived(app.entries('update'));
  const waiting = $derived(updates.filter((u) => !app.handledUpdates.has(u.id)));
  const started = $derived(updates.length > 0 || app.handledUpdates.size > 0);

  let text = $state(localStorage.getItem(DRAFT) ?? '');
  let answers = $state<Record<string, string>>({});
  let saving = $state(false);
  let error = $state('');
  // Keep half-written updates if the app closes.
  $effect(() => localStorage.setItem(DRAFT, text));

  async function save(fields: Record<string, unknown>): Promise<boolean> {
    if (saving) return false;
    saving = true;
    error = '';
    try {
      await app.log('update', fields);
      return true;
    } catch {
      error = "That couldn't be saved. Your text is still here, so please try again.";
      return false;
    } finally {
      saving = false;
    }
  }
  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (text.trim() && (await save({ text: text.trim(), source: 'update' }))) text = '';
  }
  async function answer(e: SubmitEvent, id: string) {
    e.preventDefault();
    const a = answers[id]?.trim();
    if (a) await save({ text: a, source: 'question', questionId: id });
  }
</script>

<GoalTabs on="about" />

{#if !started}
  <section class="card">
    <h2>Start here</h2>
    <p class="muted">Answer a short questionnaire, and {app.assistant} will write your bio at the next sync.</p>
    <a class="button primary" href="#/questionnaire">Start the questionnaire</a>
  </section>
{/if}

{#each app.questions as q (q.id)}
  <form class="card" onsubmit={(e) => answer(e, q.id)}>
    <label>
      <span>{app.assistant} asks: {q.text}</span>
      {#if q.why}<span class="muted">{q.why}</span>{/if}
      <textarea id="answer-{q.id}" rows="2" bind:value={answers[q.id]}></textarea>
    </label>
    <button class="quiet" disabled={saving || !answers[q.id]?.trim()}>Answer</button>
  </form>
{/each}

<form class="card" onsubmit={submit}>
  <label>
    What's new with you?
    <textarea id="update" rows="4" bind:value={text} placeholder="A schedule change, an injury, a new medication, foods you're avoiding…"></textarea>
  </label>
  <button class="primary" disabled={!text.trim() || saving}>Save</button>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</form>
<StatusChip />

{#if waiting.length}
  <section class="card">
    <h2>Added to your bio at the next sync</h2>
    {#each waiting as u (u.id)}
      <div>
        <p class="text">{u.text}</p>
        <p class="muted small">{u.topic ? `${u.topic} · ` : ''}{ago(u.loggedAt, app.now)}</p>
      </div>
    {/each}
  </section>
{/if}

<section class="card">
  <h2>Your bio</h2>
  <Markdown text={bio} />
  <p class="muted small">{app.assistant} writes this from your updates. If something's wrong, save a correction above.</p>
</section>
<CoachBox from="about" title="Ask {app.assistant}" placeholder="A question about your bio or what {app.assistant} knows about you…" />
{#if started}<a class="center" href="#/questionnaire">Answer the questionnaire again</a>{/if}

<style>
  .text { white-space: pre-wrap; overflow-wrap: anywhere; }
  .center { text-align: center; padding: 12px; }
</style>
