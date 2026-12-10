<script lang="ts">
  // Shows text from Claude, with any jargon in it explained when tapped.
  import Term from './Term.svelte';
  import { splitJargon } from '../core/glossary.ts';

  let { text }: { text: string } = $props();
</script>

{#each splitJargon(text) as part, i (i)}{#if part.term}<Term term={part.term} text={part.text} />{:else}{part.text}{/if}{/each}
