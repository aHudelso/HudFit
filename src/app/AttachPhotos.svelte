<script lang="ts">
  import NewPhotos from './NewPhotos.svelte';
  import PhotoButton from './PhotoButton.svelte';
  import { MAX_PHOTOS, type NewPhoto } from './photos.ts';

  /** A camera button and thumbnails, for photos to send with a message. They're saved with it. */
  let { photos = $bindable(), label = 'Add photos to this message', hint = 'Add a photo, such as a machine, a meal or your form.' }: { photos: NewPhoto[]; label?: string; hint?: string } = $props();
  $effect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)));
</script>

<div class="attach">
  <PhotoButton room={MAX_PHOTOS - photos.length} {label} onadd={(p) => photos.push(...p)} />
  {#if photos.length}<NewPhotos bind:photos label="Photo" />{:else}<span class="muted small hint">{hint}</span>{/if}
</div>

<style>
  .attach { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .hint { flex: 1; min-width: 0; }
</style>
