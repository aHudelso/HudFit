<script lang="ts">
  import { app } from './state.svelte.ts';

  /** Thumbnails of photos saved in the data repo. Tapping one shows it full size. */
  let { paths, label = 'Photo', small = false }: { paths: string[]; label?: string; small?: boolean } = $props();

  let urls = $state<(string | null | undefined)[]>([]);
  $effect(() => {
    const want = paths;
    urls = want.map(() => undefined);
    want.forEach((p, i) => app.photoUrl(p).then((u) => want === paths && (urls[i] = u)));
  });

  let sheet = $state<HTMLDialogElement>();
  let shown = $state<number | null>(null);
  function show(i: number) {
    shown = i;
    sheet?.showModal();
  }
</script>

<ul class="thumbs" class:small aria-label="{label}s">
  {#each paths as p, i (p)}
    <li>
      {#if urls[i]}
        <button class="thumb" onclick={(e) => { e.preventDefault(); e.stopPropagation(); show(i); }} aria-label="Show {label.toLowerCase()} {i + 1} larger">
          <img src={urls[i]} alt="" />
        </button>
      {:else}
        <span class="thumb empty" title={urls[i] === null ? 'Shows when you are online' : 'Loading'}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
          <span class="sr">{urls[i] === null ? `${label} ${i + 1} shows when you're online` : 'Loading'}</span>
        </span>
      {/if}
    </li>
  {/each}
</ul>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={sheet} aria-label="{label} {shown === null ? '' : shown + 1}" onclick={() => sheet?.close()} onclose={() => (shown = null)}>
  {#if shown !== null && urls[shown]}<img src={urls[shown]} alt="{label} {shown + 1}" />{/if}
  <button class="close" onclick={() => sheet?.close()}>Close</button>
</dialog>

<style>
  .thumbs { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
  .thumb { display: grid; place-items: center; width: 72px; height: 72px; min-height: 0; padding: 0; border-radius: 10px; overflow: hidden; background: var(--bg); color: var(--muted); }
  .small .thumb { width: 44px; height: 44px; border-radius: 8px; }
  .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .thumb svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  dialog { width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: calc(env(safe-area-inset-top) + 12px) 12px calc(env(safe-area-inset-bottom) + 12px); border: 0; background: rgb(0 0 0 / 0.92); display: none; }
  dialog[open] { display: grid; grid-template-rows: minmax(0, 1fr) auto; gap: 12px; place-items: center; }
  dialog img { max-width: 100%; max-height: 100%; object-fit: contain; border-radius: 8px; }
  .close { width: 100%; max-width: 400px; }
</style>
