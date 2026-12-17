<script lang="ts">
  import { untrack } from 'svelte';
  import { app } from '../../app/state.svelte.ts';
  import { showToast } from '../../app/toast.svelte.ts';
  import { openCheckin, type WeeklyQuestions } from '../../core/progress.ts';

  /**
   * The weekly check-in. It shows on Thursday once there's a full week of workouts, and stays until
   * it's answered or skipped, or the week ends. Claude writes this week's summary at the next sync.
   */
  const week = $derived(openCheckin(app.today, app.workouts, app.checkins as { when?: string; week?: string }[]));
  const asked = $derived.by(() => {
    const q = app.json<WeeklyQuestions>('coach/weekly-questions.json');
    return q?.week === week && Array.isArray(q.questions) ? q.questions.filter((x) => x?.id && x.text) : [];
  });
  const FEEL = ['Rough', 'Hard', 'OK', 'Good', 'Great'];
  const KEY = 'hudfit-weekly-draft';
  let feel = $state<number | null>(null);
  let text = $state('');
  let upcoming = $state('');
  let answers = $state<Record<string, string>>({});
  let saving = $state(false);
  let error = $state('');

  // Keep a half-written check-in if the app closes.
  // Only when the week changes: reading the answers here would undo each keystroke.
  $effect(() => {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    const w = week;
    untrack(() => {
      if (d?.week === w) ({ feel = null, text = '', upcoming = '', answers = {} } = d);
    });
  });
  $effect(() => {
    if (week) localStorage.setItem(KEY, JSON.stringify({ week, feel, text, upcoming, answers }));
  });

  async function save(fields: Record<string, unknown>) {
    saving = true;
    error = '';
    try {
      await app.log('checkin', { when: 'weekly', week, ...fields });
      localStorage.removeItem(KEY);
      showToast(fields.skipped ? 'Check-in skipped' : 'Check-in saved');
    } catch {
      error = "That couldn't be saved. Your answers are still here, so please try again.";
    }
    saving = false;
  }
  function submit(e: SubmitEvent) {
    e.preventDefault();
    const given = asked.filter((q) => answers[q.id]?.trim()).map((q) => ({ questionId: q.id, question: q.text, text: answers[q.id].trim() }));
    void save({
      ...(feel ? { feel } : {}),
      ...(text.trim() ? { text: text.trim() } : {}),
      ...(upcoming.trim() ? { upcoming: upcoming.trim() } : {}),
      ...(given.length ? { answers: given } : {}),
    });
  }
  const empty = $derived(!feel && !text.trim() && !upcoming.trim() && !asked.some((q) => answers[q.id]?.trim()));
</script>

{#if week}
  <form class="card" onsubmit={submit}>
    <h2>Weekly check-in</h2>
    <p class="muted">A few questions about your week. {app.assistant} writes your weekly summary at the next sync.</p>
    <fieldset>
      <legend>How did the week feel?</legend>
      <div class="feel">
        {#each FEEL as f, i (f)}
          <button type="button" class="tag" class:on={feel === i + 1} aria-pressed={feel === i + 1} onclick={() => (feel = feel === i + 1 ? null : i + 1)}>{f}</button>
        {/each}
      </div>
    </fieldset>
    <label>Anything about it?<textarea rows="2" bind:value={text} placeholder="Energy, soreness, sleep, what went well…"></textarea></label>
    <label>Anything coming up?<textarea rows="2" bind:value={upcoming} placeholder="Travel, a busy week, time off, a race…"></textarea></label>
    {#each asked as q (q.id)}
      <label>
        <span>{app.assistant} asks: {q.text}</span>
        {#if q.why}<span class="muted small">{q.why}</span>{/if}
        <textarea rows="2" bind:value={answers[q.id]}></textarea>
      </label>
    {/each}
    <div class="row">
      <button type="button" class="quiet" disabled={saving} onclick={() => save({ skipped: true })}>Skip this week</button>
      <button class="primary" disabled={saving || empty}>{saving ? 'Saving…' : 'Save'}</button>
    </div>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
  </form>
{/if}

<style>
  fieldset { border: 0; padding: 0; margin: 0 0 12px; }
  legend { margin-bottom: 8px; }
  .feel { display: flex; flex-wrap: wrap; gap: 8px; }
  .tag { background: transparent; border: 1px solid var(--line); color: var(--muted); border-radius: 99px; padding: 0 14px; font-weight: 500; }
  .tag.on { background: var(--accent-soft); border-color: var(--accent); color: var(--ink); }
  .row { display: flex; gap: 8px; justify-content: space-between; }
  .row button { flex: 1; }
</style>
