<script lang="ts">
  import { app } from '../../app/state.svelte.ts';
  import { num } from '../../core/workout.ts';
  import type { Manual } from '../../core/garmin.ts';

  /** An optional note for Claude, with recovery numbers to type in when Garmin hasn't got them. */
  let { when, numbers = false }: { when: 'morning' | 'evening'; numbers?: boolean } = $props();
  const prompt = $derived(when === 'morning' ? 'How do you feel?' : 'How was today?');
  const saved = $derived(app.checkins.find((c) => c.date === app.today && c.when === when));

  let open = $state(false);
  let saving = $state(false);
  let error = $state('');
  let text = $state('');
  let score = $state('');
  let hours = $state('');
  let hrv = $state('');
  /** A long note shows two lines until it's tapped open. */
  let expanded = $state(false);
  let long = $state(false);
  let shown = $state<HTMLElement>();
  $effect(() => {
    void saved?.text;
    if (shown && !expanded) long = shown.scrollHeight > shown.clientHeight + 1;
  });

  function edit() {
    text = saved?.text ?? '';
    score = String(saved?.manual?.sleepScore ?? '');
    hours = String(saved?.manual?.sleepHours ?? '');
    hrv = saved?.manual?.hrvStatus ?? '';
    error = '';
    open = true;
  }

  async function save(e: SubmitEvent) {
    e.preventDefault();
    const [s, h] = [num(score), num(hours)];
    if (score.trim() && (s === null || s > 100)) return void (error = 'Sleep score should be from 0 to 100.');
    if (hours.trim() && (h === null || h > 24)) return void (error = 'Hours slept should be a number, such as 7.5.');
    const manual: Manual = { ...(s !== null ? { sleepScore: Math.round(s) } : {}), ...(h !== null ? { sleepHours: h } : {}), ...(hrv ? { hrvStatus: hrv } : {}) };
    const entry = { ...(text.trim() ? { text: text.trim() } : {}), ...(Object.keys(manual).length ? { manual } : {}) };
    const empty = !Object.keys(entry).length;
    if (empty && !saved) return void (open = false);
    saving = true;
    try {
      await app.log('checkin', { when, ...entry, ...(saved ? { replaces: saved.id, ...(empty ? { deleted: true } : {}) } : {}) });
      open = false;
    } catch {
      error = "That couldn't be saved. Please try again.";
    }
    saving = false;
  }
</script>

{#if open}
  <form onsubmit={save}>
    {#if numbers || saved?.manual}
      <div class="pair">
        <label>Sleep score<input bind:value={score} inputmode="numeric" placeholder="0–100" /></label>
        <label>Hours slept<input bind:value={hours} inputmode="decimal" placeholder="7.5" /></label>
      </div>
      <label>
        HRV status
        <select bind:value={hrv}>
          <option value="">Not sure</option>
          <option value="balanced">Balanced</option>
          <option value="unbalanced">Unbalanced</option>
          <option value="low">Low</option>
          <option value="poor">Poor</option>
        </select>
      </label>
    {/if}
    <label>{prompt} <textarea bind:value={text} rows="2" placeholder="Optional"></textarea></label>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <div class="pair">
      <button type="button" onclick={() => (open = false)}>Cancel</button>
      <button class="primary" disabled={saving}>Save</button>
    </div>
  </form>
{:else}
  {#if saved?.text}
    <div class="said">
      <p class="note" class:clamped={!expanded} bind:this={shown}><span class="muted">You:</span> {saved.text}</p>
      {#if long}<button type="button" class="more" aria-expanded={expanded} onclick={() => (expanded = !expanded)}>{expanded ? 'Show less' : 'Show more'}</button>{/if}
    </div>
  {/if}
  <button class="quiet" onclick={edit}>{saved ? 'Change your check-in' : numbers ? 'Enter it myself' : prompt}</button>
{/if}

<style>
  form { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .note { white-space: pre-wrap; overflow-wrap: anywhere; }
  .clamped { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
  .said { display: grid; justify-items: start; }
  .more { background: none; color: var(--accent); font-size: 14px; font-weight: 500; min-height: 44px; padding: 0; }
</style>
