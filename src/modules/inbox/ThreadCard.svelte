<script lang="ts">
  import AttachPhotos from '../../app/AttachPhotos.svelte';
  import Jargon from '../../app/Jargon.svelte';
  import Photos from '../../app/Photos.svelte';
  import { photoFiles, type NewPhoto } from '../../app/photos.ts';
  import { app } from '../../app/state.svelte.ts';
  import { ago } from '../../core/dates.ts';
  import { waiting, type Thread, type ThreadMessage } from '../../core/inbox.ts';
  import { openBox, setBox } from './box.svelte.ts';

  const FROM: Record<string, string> = { today: 'From Today', workout: 'From Workout', nutrition: 'From Nutrition', progress: 'From Progress', goals: 'From Goals', about: 'From About me' };

  let { thread }: { thread: Thread } = $props();

  let error = $state('');
  let saving = $state(false);
  /** Photos picked for a reply, before it's sent. */
  let photos = $state<NewPhoto[]>([]);
  const answered = $derived(thread.messages.some((m) => m.reply));
  const isOpen = (kind: 'edit' | 'reply', id: string) => openBox()?.kind === kind && openBox()?.id === id;
  /** Closed, a conversation shows two lines of the first message and whether Claude has answered. */
  let expanded = $state(false);
  const writing = $derived(isOpen('reply', thread.id) || thread.messages.some((m) => isOpen('edit', m.message.id)));
  const shown = $derived(expanded || writing);
  const replied = $derived(answered && !waiting(thread));
  const first = $derived(thread.messages[0].message);
  const pictures = $derived(thread.messages.reduce((n, m) => n + (m.message.photos?.length ?? 0), 0));

  async function save(fields: Record<string, unknown>, files: { path: string; base64: string }[] = []) {
    saving = true;
    error = '';
    try {
      await app.log('inbox', fields, files);
      setBox(null);
    } catch {
      error = "That couldn't be saved. Please try again.";
    }
    saving = false;
  }
  /** An edit is a new entry that replaces the old one. It keeps its place in the conversation. */
  async function edit({ message, locked }: ThreadMessage) {
    const text = openBox()?.text.trim();
    if (!text || saving) return;
    if (locked) return void (error = `${app.assistant} has already replied to this, so it can't be changed. Copy what you need into a reply instead.`);
    if (text === message.text) return setBox(null);
    const { id: replaces, loggedAt, date, tag, replyTo, to, from, sessionId, photos: kept } = message;
    await save({ replaces, loggedAt, date, text, ...(tag ? { tag } : {}), ...(replyTo ? { replyTo } : {}), ...(to ? { to } : {}), ...(from ? { from } : {}), ...(sessionId ? { sessionId } : {}), ...(kept?.length ? { photos: kept } : {}) });
  }
  async function remove(m: ThreadMessage) {
    if (confirm('Delete this message?')) await save({ replaces: m.message.id, deleted: true, date: m.message.date });
  }
  async function reply() {
    const text = openBox()?.text.trim();
    if (!text || saving) return;
    const { files, fields } = photoFiles(photos);
    await save({ text, replyTo: thread.id, ...(thread.to ? { to: thread.to } : {}), ...(thread.from ? { from: thread.from } : {}), ...fields }, files);
    if (!error) {
      photos.forEach((p) => URL.revokeObjectURL(p.url));
      photos = [];
    }
  }
  function open(kind: 'edit' | 'reply', id: string, text = '') {
    error = '';
    setBox({ kind, id, text });
  }
</script>

{#snippet box(label: string, action: string, send: () => void, attach = false)}
  <form class="box" onsubmit={(e) => { e.preventDefault(); send(); }}>
    <label>{label}<textarea rows="3" value={openBox()?.text ?? ''} oninput={(e) => setBox({ ...openBox()!, text: e.currentTarget.value })}></textarea></label>
    {#if attach}<AttachPhotos bind:photos />{/if}
    <div class="row">
      <button type="button" class="quiet" onclick={() => { error = ''; setBox(null); }}>Cancel</button>
      <button class="primary" disabled={saving || !openBox()?.text.trim()}>{action}</button>
    </div>
  </form>
{/snippet}

<article class="card">
  <div class="top">
    <span class="marker" class:replied class:input={replied && thread.needsInput}>{replied ? (thread.needsInput ? 'Replied - Input Required' : thread.followUp ? 'Replied · more at next sync' : 'Replied') : 'Waiting'}</span>
    {#if !writing}
      <button type="button" class="link" aria-expanded={shown} aria-label={shown ? 'Hide conversation' : 'Show conversation'} onclick={() => (expanded = !expanded)}>{shown ? 'Hide' : 'Show'}</button>
    {/if}
  </div>
  {#if !shown}
    <p class="text clamped">{first.text}</p>
    <p class="muted small">{thread.tag ? `${thread.tag} · ` : ''}{ago(first.loggedAt, app.now)}{thread.messages.length > 1 ? ` · ${thread.messages.length} messages` : ''}{pictures ? ` · ${pictures} ${pictures === 1 ? 'photo' : 'photos'}` : ''}</p>
  {:else}
  {#each thread.messages as m, i (m.message.id)}
    {@const first = i === 0}
    <div class="message" class:later={!first}>
      {#if isOpen('edit', m.message.id)}
        {@render box('Change your message', 'Save', () => edit(m))}
      {:else}
        {#if !first}<p class="muted small"><b>You</b></p>{/if}
        <p class="text">{m.message.text}</p>
        {#if m.message.photos?.length}<Photos paths={m.message.photos} />{/if}
        <div class="meta">
          <p class="muted small">{first && thread.from ? `${FROM[thread.from] ?? thread.from} · ` : ''}{first && thread.tag ? `${thread.tag} · ` : ''}{ago(m.message.loggedAt, app.now)}{m.message.replaces ? ' · edited' : ''}{first && thread.status ? ` · ${thread.status}` : ''}</p>
          {#if !m.locked}
            <span class="actions">
              <button class="link" onclick={() => open('edit', m.message.id, m.message.text)}>Edit</button>
              <button class="link bad" onclick={() => remove(m)} disabled={saving}>Delete</button>
            </span>
          {/if}
        </div>
      {/if}
      {#if m.reply}
        <p class="text reply"><b>{app.assistant}:</b> <Jargon text={m.reply} /></p>
      {:else if !m.locked && (!first || !thread.status)}
        <p class="muted small">{app.assistant} will reply at the next sync, or when you tap <b>Send to {app.assistant} now</b>.</p>
      {/if}
    </div>
  {/each}
  {#if thread.followUp}<p class="muted small follow">{app.assistant} will do the rest at your next full sync.</p>{/if}
  {#if isOpen('reply', thread.id)}
    {@render box('Your reply', 'Send', reply, true)}
  {:else if answered}
    <button class="quiet" onclick={() => open('reply', thread.id)}>Reply</button>
  {/if}
  {/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</article>

<style>
  .message { display: grid; gap: 8px; grid-template-columns: minmax(0, 1fr); }
  .later { border-top: 1px solid var(--line); padding-top: 12px; }
  .text { white-space: pre-wrap; overflow-wrap: anywhere; }
  .clamped { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
  .top { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: -10px -12px -10px 0; }
  .marker { font-size: 14px; font-weight: 600; color: var(--warn); }
  .marker.replied { color: var(--good); }
  .marker.input { color: var(--accent); }
  .reply { background: var(--bg); border-radius: 10px; padding: 12px; }
  .meta { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 12px; }
  .actions { display: flex; margin-right: -12px; }
  .link { background: none; color: var(--accent); font-size: 14px; min-height: 44px; padding: 0 12px; }
  .link.bad { color: var(--bad); }
  .follow { color: var(--accent); }
  .box { display: grid; gap: 10px; }
  .row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; }
</style>
