<script lang="ts">
  import Jargon from '../../app/Jargon.svelte';
  import StatusChip from '../../app/StatusChip.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { ago } from '../../core/dates.ts';

  interface Reply { inboxId: string; status: string; reply?: string }
  const DRAFT = 'hudfit-inbox-draft';
  const tags = ['idea', 'question', 'bug', 'lifestyle'];

  let text = $state(localStorage.getItem(DRAFT) ?? '');
  let tag = $state('');
  let error = $state('');
  let saving = $state(false);
  const items = $derived(app.entries('inbox'));
  const replies = $derived(new Map((app.json<{ items: Reply[] }>('coach/inbox-status.json')?.items ?? []).map((r) => [r.inboxId, r])));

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

{#each items as item (item.id)}
  {@const reply = replies.get(item.id)}
  <article class="card">
    <p class="text">{item.text}</p>
    <p class="muted small">{item.tag ? `${item.tag} · ` : ''}{ago(item.loggedAt, app.now)}{reply ? ` · ${reply.status}` : ''}</p>
    {#if reply?.reply}
      <p class="text reply"><b>Claude:</b> <Jargon text={reply.reply} /></p>
    {:else if !reply}
      <p class="muted small">Claude will reply at the next sync.</p>
    {/if}
  </article>
{/each}

<style>
  .tags { display: flex; flex-wrap: wrap; gap: 8px; }
  .tag { background: transparent; border: 1px solid var(--line); color: var(--muted); border-radius: 99px; padding: 0 16px; font-weight: 500; }
  .tag.on { background: var(--accent-soft); border-color: var(--accent); color: var(--ink); }
  .text { white-space: pre-wrap; overflow-wrap: anywhere; }
  .reply { background: var(--bg); border-radius: 10px; padding: 12px; }
</style>
