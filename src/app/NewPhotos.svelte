<script lang="ts">
  import type { NewPhoto } from './photos.ts';

  /** Thumbnails of photos picked but not saved yet, each with a button to remove it. */
  let { photos = $bindable(), label = 'Photo' }: { photos: NewPhoto[]; label?: string } = $props();

  function remove(i: number) {
    URL.revokeObjectURL(photos[i].url);
    photos.splice(i, 1);
  }
</script>

{#if photos.length}
  <ul class="thumbs" aria-label="{label}s">
    {#each photos as p, i (p.url)}
      <li>
        <img src={p.url} alt="{label} {i + 1}" />
        <button class="remove" onclick={() => remove(i)} aria-label="Remove {label.toLowerCase()} {i + 1}">×</button>
      </li>
    {/each}
  </ul>
{/if}

<style>
  .thumbs { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
  .thumbs li { position: relative; width: 72px; height: 72px; }
  .thumbs img { width: 100%; height: 100%; object-fit: cover; border-radius: 10px; display: block; }
  .remove { position: absolute; top: -8px; right: -8px; width: 28px; min-height: 28px; padding: 0; border-radius: 50%; background: var(--surface); border: 1px solid var(--line); color: var(--ink); font-size: 18px; line-height: 1; }
</style>
