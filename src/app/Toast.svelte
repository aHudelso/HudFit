<script lang="ts">
  import { toast } from './toast.svelte.ts';
</script>

<div class="toast" role="status" aria-live="polite">
  {#if toast.text}
    {#key toast.n}
      <p>✓ {toast.text}{#if toast.link} <a href={toast.link.href} onclick={() => (toast.text = '')}>{toast.link.label}</a>{/if}</p>
    {/key}
  {/if}
</div>

<style>
  .toast { position: fixed; z-index: 3; left: 16px; right: 16px; bottom: calc(env(safe-area-inset-bottom) + 84px); display: grid; justify-items: center; pointer-events: none; }
  p { pointer-events: auto; margin: 0; max-width: 600px; padding: 12px 16px; border-radius: 12px; background: var(--accent-soft); border: 1px solid var(--accent); color: var(--ink); box-shadow: 0 6px 20px rgb(0 0 0 / 0.4); animation: up 0.2s ease-out; }
  a { color: var(--accent); margin-left: 6px; }
  @keyframes up { from { transform: translateY(12px); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { p { animation: none; } }
</style>
