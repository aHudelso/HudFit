<script lang="ts">
  import { app } from './state.svelte.ts';

  /** During a preview: says nothing is saved, and explains why syncing doesn't work. */
  let sheet = $state<HTMLDialogElement>();
  $effect(() => {
    if (app.tokenNeeded && sheet && !sheet.open) sheet.showModal();
  });

  async function setUp() {
    sheet?.close();
    await app.endPreview();
    location.hash = '#/setup';
  }

  /** Links that open Claude can't work without a data repo, so they explain instead. */
  function onClick(e: MouseEvent) {
    if (!app.preview) return;
    const link = (e.target as Element | null)?.closest?.('a[href^="https://claude.ai/"]');
    if (!link) return;
    e.preventDefault();
    app.tokenNeeded = true;
  }
</script>

<svelte:document onclickcapture={onClick} />

{#if app.preview}
  <div class="card preview" role="status">
    <p><b>Preview only.</b> This is made-up sample data. Nothing you enter here is saved.</p>
    <button class="primary" onclick={setUp}>Set up my token</button>
  </div>
{/if}

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={sheet} aria-labelledby="token-title" onclose={() => (app.tokenNeeded = false)} onclick={(e) => e.target === sheet && sheet?.close()}>
  <div class="box">
    <h2 id="token-title">This needs a token</h2>
    <p>Uploading to GitHub and syncing with your AI coach only work once HudFit is connected to your own private data repo, with a GitHub token.</p>
    <p class="muted">The setup guide walks you through it, click by click.</p>
    <div class="row">
      <button onclick={() => sheet?.close()}>Keep looking</button>
      <button class="primary" onclick={setUp}>Set up my token</button>
    </div>
  </div>
</dialog>

<style>
  .preview { display: grid; gap: 12px; border: 1px solid var(--accent-strong); }
  .preview p { margin: 0; }
  dialog { position: fixed; inset: auto 0 0; width: 100%; max-width: 640px; margin: 0 auto; padding: 0; border: 0; border-radius: 20px 20px 0 0; background: var(--surface); color: var(--ink); overscroll-behavior: contain; }
  dialog::backdrop { background: rgb(0 0 0 / 0.6); }
  .box { display: grid; gap: 14px; padding: 22px 20px calc(env(safe-area-inset-bottom) + 20px); }
  .box h2, .box p { margin: 0; }
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
</style>
