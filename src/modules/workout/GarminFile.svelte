<script lang="ts">
  import { app } from '../../app/state.svelte.ts';
  import type { GarminFile } from '../../core/garmin-files.ts';

  let { file }: { file: GarminFile } = $props();
  let busy = $state(false);
  let error = $state('');
  const fileName = $derived(`${file.date} ${file.name}.fit`.replace(/[\\/:*?"<>|]/g, '-'));

  async function save() {
    busy = true;
    error = '';
    try {
      const bytes = await app.garminFile(file.path);
      const blob = new File([bytes as Uint8Array<ArrayBuffer>], fileName, { type: 'application/octet-stream' });
      // On a phone, the share sheet's Save to Files is the most reliable way. Elsewhere, a plain download.
      if (navigator.canShare?.({ files: [blob] })) {
        try {
          await navigator.share({ files: [blob] });
        } catch (e) {
          if ((e as Error).name !== 'AbortError') throw e;
        }
      } else {
        const url = URL.createObjectURL(blob);
        const a = Object.assign(document.createElement('a'), { href: url, download: fileName });
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
    } catch (e) {
      error = (e as Error).message && !/fetch|network/i.test((e as Error).message) ? (e as Error).message : "It couldn't be downloaded. Check your connection and try again.";
    } finally {
      busy = false;
    }
  }
</script>

<section class="card">
  <h2>Garmin Connect file</h2>
  <p>Your exercises, reps and weights are in a copy of your watch's activity, named “{file.name}”. Everything else the watch recorded is kept, apart from GPS positions.</p>
  {#if file.filled < file.watchSets || file.filled < file.hudfitSets}
    <p class="muted">Your watch recorded {file.watchSets} {file.watchSets === 1 ? 'set' : 'sets'}, and you logged {file.hudfitSets} here, so only the first {file.filled} were matched, in order.</p>
  {/if}
  <ol>
    <li>Tap <b>Save the file</b>, then <b>Save to Files</b>.</li>
    <li>In Garmin Connect on the web (connect.garmin.com), delete the original activity from this workout.</li>
    <li>Choose <b>Import Data</b>, and pick the file.</li>
  </ol>
  <button onclick={save} disabled={busy}>{busy ? 'Getting it…' : 'Save the file'}</button>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</section>

<style>
  ol { padding-left: 20px; }
  li { margin: 4px 0; }
</style>
