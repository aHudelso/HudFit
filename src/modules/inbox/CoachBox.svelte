<script lang="ts">
  import { untrack } from 'svelte';
  import { app } from '../../app/state.svelte.ts';
  import { showToast } from '../../app/toast.svelte.ts';
  import AttachPhotos from '../../app/AttachPhotos.svelte';
  import { photoFiles, type NewPhoto } from '../../app/photos.ts';
  import ThreadCard from './ThreadCard.svelte';

  /**
   * A message for the coach, written on any screen. `from` says which, so Claude knows what it's about.
   * The latest conversations from this screen show underneath, and all of them are on the Coach inbox page.
   */
  type From = 'today' | 'workout' | 'nutrition' | 'progress' | 'goals' | 'about' | 'coach';
  let { from, title, placeholder, sessions = [], show = 2 }: {
    from: From; title?: string; placeholder?: string; show?: number;
    /** On Workout: planned sessions the message can be about. */
    sessions?: { id: string; label: string }[];
  } = $props();

  const KEY = $derived(`hudfit-coach-draft-${from}`);
  let open = $state(false);
  let text = $state('');
  let sessionId = $state('');
  let photos = $state<NewPhoto[]>([]);
  let saving = $state(false);
  let error = $state('');
  let sent = $state(false);
  // Bring back a half-written message. Only when the screen opens: reading `text` here would undo each keystroke.
  $effect(() => {
    const saved = localStorage.getItem(KEY) ?? '';
    untrack(() => {
      text = saved;
      if (saved || from === 'coach') open = true;
    });
  });
  $effect(() => {
    if (text) localStorage.setItem(KEY, text);
    else localStorage.removeItem(KEY);
  });
  const mine = $derived(from === 'coach' ? app.coachThreads : app.coachThreads.filter((t) => t.from === from).slice(0, show));

  async function send(e: SubmitEvent) {
    e.preventDefault();
    if (!text.trim() || saving) return;
    saving = true;
    error = '';
    try {
      const { files, fields } = photoFiles(photos);
      await app.log('inbox', { text: text.trim(), to: 'coach', from, ...(sessionId ? { sessionId } : {}), ...fields }, files);
      photos.forEach((p) => URL.revokeObjectURL(p.url));
      photos = [];
      text = '';
      sessionId = '';
      open = from === 'coach';
      sent = true;
      showToast('Sent to Coach inbox', from === 'coach' ? undefined : { href: '#/coach', label: 'Open' });
    } catch {
      error = "That couldn't be saved. Your message is still here, so please try again.";
    }
    saving = false;
  }
</script>

<section class="card">
  <h2>{title ?? `Message ${app.assistant}`}</h2>
  {#if open}
    <form onsubmit={send}>
      <label for="coach-{from}" class="sr">Your message</label>
      <textarea id="coach-{from}" bind:value={text} rows="3" placeholder={placeholder ?? 'A question, or something to change…'} aria-describedby="coach-{from}-where"></textarea>
      <AttachPhotos bind:photos />
      <p class="muted small" id="coach-{from}-where">Goes to your <a href="#/coach">Coach inbox</a>. {app.assistant} replies at the next sync.</p>
      {#if sessions.length}
        <label>About<select bind:value={sessionId}><option value="">Nothing in particular</option>{#each sessions as s (s.id)}<option value={s.id}>{s.label}</option>{/each}</select></label>
      {/if}
      <div class="row">
        {#if from !== 'coach'}<button type="button" class="quiet" onclick={() => (open = false)}>Cancel</button>{/if}
        <button class="primary" disabled={!text.trim() || saving}>Send</button>
      </div>
      {#if error}<p class="error" role="alert">{error}</p>{/if}
    </form>
  {:else}
    <button class="quiet" onclick={() => { open = true; sent = false; }}>Write a message</button>
  {/if}
  {#if sent}<p class="muted small">✓ Sent to your <a href="#/coach">Coach inbox</a>. {app.assistant} replies at the next sync, or tap <b>Send to {app.assistant} now</b> there.</p>{/if}
  {#if from !== 'coach' && app.coachThreads.length}<a class="small" href="#/coach">All messages with {app.assistant} ›</a>{/if}
</section>
{#each mine as thread (thread.id)}<ThreadCard {thread} />{/each}

<style>
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .row:has(> :only-child) { grid-template-columns: 1fr; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
