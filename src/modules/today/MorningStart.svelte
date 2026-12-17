<script lang="ts">
  import { app, claudeLink } from '../../app/state.svelte.ts';

  /** Morning sync, in two steps: "How do you feel?" first (or skip it), so one sync picks it up. Then open Claude. */
  const saved = $derived(app.checkins.find((c) => c.date === app.today && c.when === 'morning'));
  let step = $state<'start' | 'feel' | 'go'>('start');
  let text = $state('');
  let saving = $state(false);
  let error = $state('');

  function begin() {
    text = saved?.text ?? '';
    error = '';
    step = 'feel';
  }
  async function next(e: SubmitEvent) {
    e.preventDefault();
    const t = text.trim();
    if (t && t !== saved?.text) {
      saving = true;
      try {
        await app.log('checkin', { when: 'morning', ...(saved?.manual ? { manual: saved.manual } : {}), text: t, ...(saved ? { replaces: saved.id } : {}) });
      } catch {
        saving = false;
        return void (error = "That couldn't be saved. Please try again.");
      }
      saving = false;
    }
    step = 'go';
  }
</script>

{#if step === 'start'}
  <button class="primary" onclick={begin}>Morning sync</button>
{:else if step === 'feel'}
  <form onsubmit={next}>
    <label>How do you feel?<textarea rows="3" bind:value={text} placeholder="Sleep, soreness, energy, anything coming up today…"></textarea></label>
    <p class="muted small">Optional. {app.assistant} reads it in this sync.</p>
    <div class="row">
      <button type="button" class="quiet" onclick={() => (step = 'go')}>Skip</button>
      <button class="primary" disabled={saving}>{saving ? 'Saving…' : 'Next'}</button>
    </div>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
  </form>
{:else if app.pending}
  <button class="primary" onclick={() => app.sync()} disabled={app.busy}>{app.busy ? 'Uploading…' : 'Upload first'}</button>
  <p class="muted small">Your check-in uploads first, so {app.assistant} can read it.</p>
{:else}
  <a class="button primary" href={claudeLink('/morning')} target="_blank" rel="noopener" onclick={() => (step = 'start')}>Open {app.assistant} for the morning sync</a>
  <p class="muted small">Opens the Claude app with the command ready. Send it there, then come back.</p>
{/if}

<style>
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
</style>
