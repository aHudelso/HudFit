<script lang="ts">
  import type { Snippet } from 'svelte';
  import { isOpen, setOpen } from './fold.svelte.ts';

  /** A card whose heading folds it down to one line. It remembers whether it was left open. */
  let { id, title, summary = '', start = true, children }: { id: string; title: string; summary?: string; start?: boolean; children: Snippet } = $props();
  const open = $derived(isOpen(id, start));
</script>

<section class="card" id="fold-{id}">
  <h2>
    <button type="button" class="head" aria-expanded={open} aria-controls="fold-{id}-body" onclick={() => setOpen(id, !open)}>
      <span class="titles">
        <span>{title}</span>
        {#if !open && summary}<span class="summary muted small">{summary}</span>{/if}
      </span>
      <span class="chevron" class:up={open} aria-hidden="true">⌄</span>
    </button>
  </h2>
  {#if open}<div class="body" id="fold-{id}-body">{@render children()}</div>{/if}
</section>

<style>
  section { scroll-margin-top: 12px; }
  .head { display: flex; width: 100%; min-height: 44px; margin: -8px 0; padding: 8px 0; justify-content: space-between; align-items: center; gap: 12px; background: none; border-radius: 0; color: var(--ink); font: inherit; text-align: left; }
  .titles { display: grid; gap: 2px; min-width: 0; }
  .summary { font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .chevron { color: var(--muted); font-size: 22px; line-height: 1; transition: transform 0.15s; }
  .chevron.up { transform: rotate(180deg); }
  .body { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); }
</style>
