<script lang="ts">
  import { glossary } from './glossary.svelte.ts';

  let sheet: HTMLDialogElement;
  $effect(() => {
    if (glossary.open && !sheet.open) sheet.showModal();
  });
  const close = () => sheet.close();
</script>

<!-- Tapping outside the box closes it. The keyboard's Escape key already does. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={sheet} aria-labelledby="sheet-title" onclose={() => (glossary.open = null)} onclick={(e) => e.target === sheet && close()}>
  <div class="box">
    <h2 id="sheet-title">{glossary.open?.term}</h2>
    <p>{glossary.open?.text}</p>
    <div class="row">
      <!-- Changing pages closes the sheet. Closing it here would empty the link first. -->
      <a class="button" href="#/help/{encodeURIComponent(glossary.open?.term ?? '')}">Open Help</a>
      <button class="primary" onclick={close}>Got it</button>
    </div>
  </div>
</dialog>
<svelte:window onhashchange={() => sheet.open && close()} />

<style>
  dialog { position: fixed; inset: auto 0 0; width: 100%; max-width: 640px; margin: 0 auto; padding: 0; border: 0; border-radius: 20px 20px 0 0; background: var(--surface); color: var(--ink); overscroll-behavior: contain; }
  dialog::backdrop { background: rgb(0 0 0 / 0.6); }
  .box { display: grid; gap: 14px; padding: 22px 20px calc(env(safe-area-inset-bottom) + 20px); overflow-wrap: anywhere; }
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  @media (prefers-reduced-motion: no-preference) {
    dialog[open] { animation: up 0.2s ease-out; }
    @keyframes up { from { transform: translateY(40px); opacity: 0; } }
  }
</style>
