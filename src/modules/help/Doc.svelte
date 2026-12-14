<script lang="ts">
  import { marked } from 'marked';
  import helpText from '../../../docs/help.md?raw';
  import guideText from '../../../docs/setup-guide.md?raw';
  import scienceText from '../../../docs/science.md?raw';
  import { app } from '../../app/state.svelte.ts';

  let { doc, param = '' }: { doc: 'help' | 'science' | 'guide'; param?: string } = $props();

  const texts = { help: helpText, science: scienceText, guide: guideText };
  // Links to other files go to this app's own repo on GitHub, worked out from the site's address.
  const owner = /^([\w-]+)\.github\.io$/.exec(location.hostname)?.[1];
  const repoFiles = owner ? `https://github.com/${owner}${import.meta.env.BASE_URL}blob/HEAD/` : '';

  // These files ship with the app, so it's safe to show them as HTML. Never do this with data from a repo.
  const html = $derived.by(() => {
    const source = texts[doc];
    const links = new Map([...source.matchAll(/^(\d+)\. .*\]\((https:[^)]+)\)\s*$/gm)].map((m) => [m[1], m[2]]));
    return marked
      .parse(source.replace(/^# .*\n/, ''), { async: false })
      // Turn numbers like [3] into links to that source.
      .replace(/\[(\d+)\]/g, (all, n) => (links.has(n) ? `<a class="cite" href="${links.get(n)}" aria-label="Source ${n}">${all}</a>` : all))
      .replace(/<a href="\.\.\/([^"]+)">(.*?)<\/a>/g, (_, file, text) => (repoFiles ? `<a href="${repoFiles}${file}">${text}</a>` : text))
      .replaceAll('href="http', 'target="_blank" rel="noopener" href="http');
  });
  // svelte-ignore state_referenced_locally
  let query = $state(param);
  let sections = $state<{ title: string; el: HTMLElement }[]>([]);
  $effect(() => {
    void html;
    sections = [...body.querySelectorAll<HTMLElement>(':scope > h2')].map((el) => ({ title: el.textContent!, el }));
  });
  let body: HTMLElement;
  let found = $state(true);

  // Hide the rows and paragraphs that don't match, and any headings left with nothing under them.
  $effect(() => {
    void html;
    const q = query.trim().toLowerCase();
    const shown = new Set<Element>();
    let section: Element | null = null;
    let sub: Element | null = null;
    found = false;
    for (const el of body.children) {
      if (el.tagName === 'H2') { section = el; sub = null; continue; }
      if (el.tagName === 'H3') { sub = el; continue; }
      const parts = [...el.querySelectorAll<HTMLElement>('tbody tr, li')];
      const headingHit = [section, sub].some((h) => h?.textContent!.toLowerCase().includes(q));
      let hit = false;
      for (const part of parts.length ? parts : [el as HTMLElement]) {
        const match = headingHit || part.textContent!.toLowerCase().includes(q);
        part.hidden = !match;
        hit ||= match;
      }
      (el as HTMLElement).hidden = !hit;
      if (!hit) continue;
      found = true;
      if (section) shown.add(section);
      if (sub) shown.add(sub);
    }
    for (const h of body.querySelectorAll<HTMLElement>(':scope > h2, :scope > h3')) h.hidden = !shown.has(h);
  });
</script>

{#if doc !== 'guide'}
<input id="search" type="search" bind:value={query} placeholder="Search" aria-label="Search this page" autocapitalize="off" autocorrect="off" />
{#if !query.trim()}
  <div class="jump">
    {#each sections as s (s.title)}<button onclick={() => s.el.scrollIntoView()}>{s.title}</button>{/each}
  </div>
{/if}
{/if}
{#if !found}<p class="muted">Nothing found. Try another word, or ask in the {app.assistant} inbox.</p>{/if}
<div class="doc" bind:this={body}>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  {@html html}
</div>
{#if doc === 'guide' && !app.connected}<a class="button primary" href="#/setup">Go to the connect screen</a>{/if}

<style>
  .jump { display: flex; flex-wrap: wrap; gap: 8px; }
  .jump button { min-height: 44px; padding: 0 14px; border-radius: 99px; background: var(--surface); font-size: 14px; font-weight: 500; }
  .doc { overflow-wrap: anywhere; }
  .doc :global(.cite) { text-decoration: none; padding: 6px 1px; }
  .doc :global(h2), .doc :global(h3) { scroll-margin-top: calc(env(safe-area-inset-top) + 8px); }
  .doc :global(h2) { margin: 28px 0 8px; font-size: 22px; }
  .doc :global(h3) { margin: 22px 0 6px; font-size: 17px; }
  .doc :global(p), .doc :global(ul), .doc :global(ol) { margin: 8px 0; }
  .doc :global(li) { margin: 4px 0; }
  .doc :global(blockquote) { margin: 0; color: var(--muted); }
  .doc :global(hr) { border: 0; border-top: 1px solid var(--line); margin: 20px 0; }
  .doc :global(code) { background: var(--surface); padding: 2px 6px; border-radius: 6px; font-size: 14px; }
  .doc :global(table) { width: 100%; border-collapse: collapse; font-size: 15px; }
  .doc :global(thead) { display: none; }
  .doc :global(td) { padding: 10px 8px 10px 0; border-bottom: 1px solid var(--line); vertical-align: top; }
  .doc :global(td:first-child) { width: 34%; }
  .doc :global([hidden]) { display: none; }
</style>
