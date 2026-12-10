<script lang="ts">
  // Shows Markdown from the data repo. Everything is shown as text, so nothing in it can run as code.
  import { marked, type Token, type Tokens } from 'marked';

  let { text }: { text: string } = $props();
  const tokens = $derived(marked.lexer(text));
</script>

{#snippet inline(list: Token[] | undefined)}
  {#each list ?? [] as t, i (i)}
    {#if t.type === 'strong'}<b>{@render inline(t.tokens)}</b>
    {:else if t.type === 'em'}<em>{@render inline(t.tokens)}</em>
    {:else if t.type === 'br'}<br />
    {:else if 'tokens' in t && t.tokens}{@render inline(t.tokens)}
    {:else if t.type === 'codespan'}{t.text}
    {:else if t.type === 'escape'}{t.text}
    {:else}{t.raw}{/if}
  {/each}
{/snippet}

{#snippet blocks(list: Token[])}
  {#each list as t, i (i)}
    {#if t.type === 'heading'}<h3>{@render inline(t.tokens)}</h3>
    {:else if t.type === 'paragraph'}<p>{@render inline(t.tokens)}</p>
    {:else if t.type === 'text'}<span>{@render inline(t.tokens ?? [t])}</span>
    {:else if t.type === 'list'}
      <ul>
        {#each (t as Tokens.List).items as item, n (n)}<li>{@render blocks(item.tokens)}</li>{/each}
      </ul>
    {:else if t.type !== 'space' && t.type !== 'hr'}<p>{t.raw}</p>{/if}
  {/each}
{/snippet}

<div class="md">{@render blocks(tokens)}</div>

<style>
  .md { display: grid; gap: 10px; grid-template-columns: minmax(0, 1fr); overflow-wrap: anywhere; }
  h3 { margin: 8px 0 0; font-size: 16px; color: var(--accent); }
  li { margin: 4px 0; }
</style>
