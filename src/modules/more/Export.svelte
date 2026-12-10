<script lang="ts">
  import { app, explain, isIPhone } from '../../app/state.svelte.ts';
  import { localDate } from '../../core/dates.ts';

  let working = $state(false);
  let error = $state('');
  let ready = $state.raw<{ file: File; count: number; complete: boolean } | null>(null);

  async function prepare() {
    working = true;
    error = '';
    ready = null;
    try {
      const { bytes, count, complete } = await app.exportZip();
      ready = { file: new File([bytes], `HudFit-${localDate()}.zip`, { type: 'application/zip' }), count, complete };
    } catch (e) {
      error = explain(e);
    }
    working = false;
  }

  // Saving is its own tap, because the iPhone's Share menu only opens right after one.
  async function save() {
    const { file } = ready!;
    if (isIPhone && navigator.canShare?.({ files: [file] })) {
      try {
        return await navigator.share({ files: [file] });
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return; // closed the menu
      }
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
  const size = (n: number) => (n < 1_000_000 ? `${Math.max(1, Math.round(n / 1000))} KB` : `${(n / 1_000_000).toFixed(1)} MB`);
</script>

<section class="card">
  <p>Download a copy of everything HudFit knows about you, as one ZIP file.</p>
  <p class="muted">Your data is already kept safe in your private GitHub repo, so this is only an extra copy.</p>
  <button class={ready ? 'quiet' : 'primary'} onclick={prepare} disabled={working}>{working ? 'Gathering your data…' : ready ? 'Start again' : 'Get my data'}</button>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</section>

{#if ready}
  <section class="card" role="status">
    <h2>Ready to save</h2>
    <p class="muted">{ready.count.toLocaleString()} files, {size(ready.file.size)}</p>
    {#if !ready.complete}<p class="warn">You're offline, so this has only what's on this phone. For everything, try again with a connection.</p>{/if}
    <p>It includes your <b>health information</b>, so keep it somewhere private.</p>
    <button class="primary" onclick={save}>Save ZIP file</button>
    {#if isIPhone}<p class="muted small">In the menu that opens, choose <b>Save to Files</b>.</p>{/if}
  </section>
{/if}

<style>
  .warn { color: var(--warn); }
</style>
