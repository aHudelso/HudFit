<script lang="ts">
  import { app } from '../../app/state.svelte.ts';

  const links = $derived([
    ['progress', 'Progress', 'Weekly summaries, charts and every workout'],
    ['coach', 'Coach inbox', `Your conversations with ${app.assistant}`],
    ['inbox', `${app.assistant} inbox`, 'Ideas, bugs and design suggestions for the app'],
    ['help', 'Help', 'Acronyms and how to use the app'],
    ['guide', 'Setup guide', 'Getting started and linking your assistant'],
    ['science', 'Science', 'The research behind the advice'],
    ['export', 'Export my data', 'Save a copy of everything'],
    ['settings', 'Settings', 'Preferences, connections and the app version'],
  ]);
</script>

<div class="list">
  {#each links as [id, title, about] (id)}
    <a href="#/{id}"><span><b>{title}</b><span class="muted small">{about}</span></span><span class="muted" aria-hidden="true">›</span></a>
  {/each}
</div>

<style>
  .list { background: var(--surface); border-radius: 16px; overflow: hidden; }
  a { display: flex; justify-content: space-between; align-items: center; padding: 14px 16px; min-height: 60px; color: var(--ink); text-decoration: none; }
  a + a { border-top: 1px solid var(--line); }
  a > span:first-child { display: grid; gap: 2px; }
</style>
