<script lang="ts">
  import StatusChip from '../../app/StatusChip.svelte';
  import { app } from '../../app/state.svelte.ts';
  import ThreadCard from './ThreadCard.svelte';

  const DRAFT = 'hudfit-inbox-draft';
  const tags = ['idea', 'question', 'bug', 'lifestyle'];

  let text = $state(localStorage.getItem(DRAFT) ?? '');
  let tag = $state('');
  let error = $state('');
  let saving = $state(false);

  // Keep half-written messages if the app closes.
  $effect(() => localStorage.setItem(DRAFT, text));

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (!text.trim() || saving) return;
    saving = true;
    error = '';
    try {
      await app.log('inbox', { text: text.trim(), ...(tag ? { tag } : {}) });
      text = '';
      tag = '';
    } catch {
      error = "That couldn't be saved. Your message is still here, so please try again.";
    }
    saving = false;
  }
</script>

<form class="card" onsubmit={submit}>
  <label>
    Message for Claude
    <textarea id="message" bind:value={text} rows="4" placeholder="An idea, a question, a problem…"></textarea>
  </label>
  <div class="tags">
    {#each tags as t (t)}
      <button type="button" class="tag" class:on={tag === t} aria-pressed={tag === t} onclick={() => (tag = tag === t ? '' : t)}>{t[0].toUpperCase() + t.slice(1)}</button>
    {/each}
  </div>
  <button class="primary" disabled={!text.trim() || saving}>Submit</button>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</form>
<StatusChip />

{#each app.inbox as thread (thread.id)}<ThreadCard {thread} />{/each}

<style>
  .tags { display: flex; flex-wrap: wrap; gap: 8px; }
  .tag { background: transparent; border: 1px solid var(--line); color: var(--muted); border-radius: 99px; padding: 0 16px; font-weight: 500; }
  .tag.on { background: var(--accent-soft); border-color: var(--accent); color: var(--ink); }
</style>
