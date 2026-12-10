<script lang="ts">
  import { glossary, meaningOf } from './glossary.svelte.ts';

  /** A word that shows its meaning when tapped. Don't put one inside a link or button. */
  let { term, text = term }: { term: string; text?: string } = $props();
  const meaning = $derived(meaningOf(term));
</script>

{#if meaning}<button type="button" class="term" aria-haspopup="dialog" onclick={() => (glossary.open = meaning)}>{text}</button>{:else}{text}{/if}

<style>
  /* The padding makes it easier to tap, and the margin keeps it from changing the line height. */
  .term { display: inline; min-height: 0; padding: 10px 4px; margin: -10px -4px; border-radius: 6px; background: none; color: inherit; font: inherit; text-align: inherit; text-decoration: underline dotted var(--accent); text-decoration-thickness: 1.5px; text-underline-offset: 4px; }
</style>
