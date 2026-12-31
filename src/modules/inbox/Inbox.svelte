<script lang="ts">
  import StatusChip from '../../app/StatusChip.svelte';
  import { app, claudeLink } from '../../app/state.svelte.ts';
  import ThreadCard from './ThreadCard.svelte';
  import SendNow from './SendNow.svelte';
  import { showToast } from '../../app/toast.svelte.ts';
  import AttachPhotos from '../../app/AttachPhotos.svelte';
  import { photoFiles, type NewPhoto } from '../../app/photos.ts';

  const DRAFT = 'hudfit-inbox-draft';
  const tags: [string, string][] = [['idea', 'Idea'], ['bug', 'Bug'], ['ui', 'Screen or design']];

  let text = $state(localStorage.getItem(DRAFT) ?? '');
  let tag = $state('');
  let photos = $state<NewPhoto[]>([]);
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
      const { files, fields } = photoFiles(photos);
      await app.log('inbox', { text: text.trim(), to: 'app', ...(tag ? { tag } : {}), ...fields }, files);
      photos.forEach((p) => URL.revokeObjectURL(p.url));
      photos = [];
      text = '';
      tag = '';
      showToast(`Sent to ${app.assistant} inbox`);
    } catch {
      error = "That couldn't be saved. Your message is still here, so please try again.";
    }
    saving = false;
  }
</script>

<p class="muted">Ideas, bugs and design suggestions for the HudFit app. {app.assistant} adds them to your backlog, to work out in a planning session. For training, food or your plan, message {app.assistant} from any screen, or use the <a href="#/coach">Coach inbox</a>.</p>
<form class="card" onsubmit={submit}>
  <label>
    Your idea or problem
    <textarea id="message" bind:value={text} rows="4" placeholder="Something to add, change or fix in the app…" aria-describedby="message-where"></textarea>
  </label>
  <AttachPhotos bind:photos label="Add photos, such as a screenshot" hint="Add a photo, such as a screenshot of the screen it's about." />
  <p class="muted small" id="message-where">Goes to this inbox ({app.assistant} inbox), for app feedback. It shows below once sent.</p>
  <div class="tags">
    {#each tags as [t, label] (t)}
      <button type="button" class="tag" class:on={tag === t} aria-pressed={tag === t} onclick={() => (tag = tag === t ? '' : t)}>{label}</button>
    {/each}
  </div>
  <button class="primary" disabled={!text.trim() || saving}>Send</button>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</form>
<StatusChip />

<SendNow threads={app.inbox} />

{#each app.inbox as thread (thread.id)}<ThreadCard {thread} />{/each}

<style>
  .tags { display: flex; flex-wrap: wrap; gap: 8px; }
  .tag { background: transparent; border: 1px solid var(--line); color: var(--muted); border-radius: 99px; padding: 0 16px; font-weight: 500; }
  .tag.on { background: var(--accent-soft); border-color: var(--accent); color: var(--ink); }
</style>
