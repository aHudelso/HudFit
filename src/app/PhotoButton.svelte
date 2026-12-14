<script lang="ts">
  import { openPhoto, savedCopy } from '../modules/nutrition/scan.ts';
  import type { NewPhoto } from './photos.ts';


  /**
   * One camera button. It opens the phone's photo picker, which also offers the camera.
   * Each photo is shrunk to a copy that's small enough to upload but keeps labels readable.
   */
  let { onadd, room = 6, label = 'Add a photo' }: { onadd: (photos: NewPhoto[]) => void; room?: number; label?: string } = $props();

  let adding = $state(false);
  let error = $state('');

  async function pick(e: Event & { currentTarget: HTMLInputElement }) {
    const files = [...(e.currentTarget.files ?? [])];
    e.currentTarget.value = ''; // so the same photo can be chosen again
    error = files.length > room ? `Only ${room} more ${room === 1 ? 'fits' : 'fit'}, so the rest were left out.` : '';
    adding = true;
    const added: NewPhoto[] = [];
    for (const file of files.slice(0, room)) {
      const url = URL.createObjectURL(file);
      try {
        added.push({ url, base64: savedCopy(await openPhoto(url)) });
      } catch {
        URL.revokeObjectURL(url);
        error = "A photo couldn't be opened. Please try another one.";
      }
    }
    adding = false;
    if (added.length) onadd(added);
  }
</script>

<label class="camera" class:busy={adding} aria-label={adding ? 'Adding photos' : label}>
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
  <input type="file" accept="image/*" multiple onchange={pick} disabled={adding || room < 1} />
</label>
{#if error}<p class="error small" role="alert">{error}</p>{/if}

<style>
  .camera { position: relative; display: grid; place-items: center; width: 44px; height: 44px; flex: none; border-radius: 50%; background: var(--bg); color: var(--accent); cursor: pointer; overflow: hidden; }
  .camera:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }
  .camera.busy { opacity: 0.5; }
  .camera svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; }
  .camera input { position: absolute; inset: 0; opacity: 0; cursor: pointer; padding: 0; min-height: 0; }
</style>
