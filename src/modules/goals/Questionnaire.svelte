<script lang="ts">
  import { app } from '../../app/state.svelte.ts';
  import { questionnaire, toUpdates } from './questionnaire.ts';

  const DRAFT = 'hudfit-questionnaire-draft';
  function load(): Record<string, string> {
    try {
      return JSON.parse(localStorage.getItem(DRAFT) ?? '{}');
    } catch {
      return {};
    }
  }
  let answers = $state<Record<string, string>>(load());
  let saving = $state(false);
  let error = $state('');
  const ready = $derived(toUpdates(answers).length > 0);
  $effect(() => localStorage.setItem(DRAFT, JSON.stringify(answers)));

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (saving || !ready) return;
    saving = true;
    error = '';
    try {
      // Clear each answer as it's saved, so trying again after a failure can't save it twice.
      for (const { topic, text, ids } of toUpdates($state.snapshot(answers))) {
        const weight = ids.includes('weight') ? Number(answers.weight) : 0;
        await app.log('update', { text, topic, source: 'questionnaire' });
        for (const id of ids) delete answers[id];
        if (weight >= 50 && weight <= 1000) await app.log('weighin', { weightLb: weight, note: 'From the questionnaire' });
      }
      location.hash = '#/about';
    } catch {
      error = "Some answers couldn't be saved. The ones still shown here are safe, so please try again.";
    }
    saving = false;
  }
</script>

<p class="muted">Skip anything you like. Short answers are fine, and you can add more any time. It's saved only on this phone and in your private repo.</p>

<form onsubmit={submit}>
  {#each questionnaire as section (section.topic)}
    <section class="card">
      <h2>{section.topic}</h2>
      {#if section.note}<p class="muted">{section.note}</p>{/if}
      {#each section.fields as f (f.id)}
        <label>
          {f.label}
          {#if f.kind === 'select'}
            <select id="q-{f.id}" bind:value={answers[f.id]}>
              <option value={undefined}>Choose…</option>
              {#each f.options ?? [] as o (o)}<option>{o}</option>{/each}
            </select>
          {:else if f.kind === 'text'}
            <textarea id="q-{f.id}" rows="2" bind:value={answers[f.id]} placeholder={f.hint}></textarea>
          {:else if f.kind === 'weight'}
            <input id="q-{f.id}" inputmode="decimal" value={answers[f.id] ?? ''} oninput={(e) => (answers[f.id] = e.currentTarget.value)} placeholder={f.hint} />
          {:else}
            <input id="q-{f.id}" type={f.kind === 'date' ? 'date' : 'text'} bind:value={answers[f.id]} placeholder={f.hint} />
          {/if}
        </label>
      {/each}
    </section>
  {/each}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <button class="primary" disabled={!ready || saving}>{saving ? 'Saving…' : 'Save answers'}</button>
</form>

<style>
  form { display: grid; gap: 14px; grid-template-columns: minmax(0, 1fr); }
</style>
