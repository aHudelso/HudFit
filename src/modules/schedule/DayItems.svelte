<script lang="ts">
  import { app } from '../../app/state.svelte.ts';
  import { timeText } from '../../core/dates.ts';
  import type { Item } from '../../core/schedule.ts';

  let { items }: { items: Item[] } = $props();
  const when = (x: Item) => (x.allDay ? 'All day' : x.start ? timeText(x.start) : 'Any time');
  const isOurs = (x: Item) => !!x.block || x.kind === 'hudfit';
  const waiting = (x: Item) => !!x.block && [...app.calendarChanges.add, ...app.calendarChanges.move].includes(x.block);
  function finished(x: Item): boolean {
    const s = x.block?.sessionId ? app.workoutPlan.sessions.find((p) => p.id === x.block!.sessionId) : undefined;
    return !!s && app.done(s);
  }
</script>

{#if items.length}
  <ul>
    {#each items as x, i (i)}
      <li class:ours={isOurs(x)}>
        <span class="small muted">{when(x)}</span>
        <span class="title">
          {x.title}{#if finished(x)}<span class="done">{' '}✓</span>{:else if waiting(x)}<span class="muted small">{' '}· waiting for your OK</span>{/if}
        </span>
      </li>
    {/each}
  </ul>
{:else}
  <p class="muted small">Nothing planned.</p>
{/if}

<style>
  ul { list-style: none; padding: 0; display: grid; gap: 8px; }
  li { display: grid; grid-template-columns: 76px minmax(0, 1fr); gap: 10px; align-items: baseline; padding-left: 10px; border-left: 3px solid var(--line); }
  li.ours { border-color: var(--accent); }
  .title { overflow-wrap: anywhere; }
  .ours .title { font-weight: 600; }
  .ours .title .small { font-weight: 400; }
  .done { color: var(--good); }
</style>
