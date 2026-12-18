<script lang="ts">
  import { app } from '../../app/state.svelte.ts';

  const inboxes = $derived([
    ['inbox', `${app.assistant} inbox`, 'Ideas, bugs and design suggestions for the app'],
    ['coach', 'Coach inbox', `Your conversations with ${app.assistant}`],
  ]);
  const pages = [
    ['goals', 'Goals', 'Your phase, your goals, and About me'],
    ['help', 'Help', 'Acronyms and how to use the app'],
    ['guide', 'Setup guide', 'Getting started and linking your assistant'],
    ['science', 'Science', 'The research behind the advice'],
    ['export', 'Export my data', 'Save a copy of everything'],
    ['settings', 'Settings', 'Preferences, connections and the app version'],
  ];
</script>

{#snippet list(title: string, links: string[][])}
  <section aria-labelledby="more-{title}">
    <h2 id="more-{title}" class="muted small">{title}</h2>
    <div class="list">
      {#each links as [id, name, about] (id)}
        <a href="#/{id}"><span><b>{name}</b><span class="muted small">{about}</span></span><span class="muted" aria-hidden="true">›</span></a>
      {/each}
    </div>
  </section>
{/snippet}

{@render list('Inboxes', inboxes)}
{@render list('Everything else', pages)}

<style>
  section { display: grid; gap: 8px; }
  h2 { margin: 0 0 0 4px; font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
  .list { background: var(--surface); border-radius: 16px; overflow: hidden; }
  a { display: flex; justify-content: space-between; align-items: center; padding: 14px 16px; min-height: 60px; color: var(--ink); text-decoration: none; }
  a + a { border-top: 1px solid var(--line); }
  a > span:first-child { display: grid; gap: 2px; }
</style>
