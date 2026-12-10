<script lang="ts">
  import { untrack } from 'svelte';
  import { localIso } from '../../core/dates.ts';
  import { GOAL_TYPES, type Goal } from '../../core/goals.ts';
  import { ulid } from '../../core/ids.ts';

  let { goal, onsave, oncancel }: { goal?: Goal; onsave: (g: Goal) => void; oncancel: () => void } = $props();

  const start = untrack(() => goal) ?? { id: ulid(), title: '', type: 'strength' as const, status: 'active' as const, createdAt: localIso() };
  let draft = $state<Goal>({ target: '', targetDate: '', why: '', ...start });

  function submit(e: SubmitEvent) {
    e.preventDefault();
    if (draft.title.trim()) onsave($state.snapshot(draft));
  }
</script>

<form onsubmit={submit}>
  <label>Goal<input id="goal-title" bind:value={draft.title} placeholder="Run a 5K without stopping" /></label>
  <label>
    Type
    <select id="goal-type" bind:value={draft.type}>
      {#each Object.entries(GOAL_TYPES) as [id, label] (id)}<option value={id}>{label}</option>{/each}
    </select>
  </label>
  <label><span>Target <span class="muted">(optional)</span></span><input id="goal-target" bind:value={draft.target} placeholder="How you'll know you did it" /></label>
  <label><span>Target date <span class="muted">(optional)</span></span><input id="goal-date" type="date" bind:value={draft.targetDate} /></label>
  <label><span>Why it matters <span class="muted">(optional)</span></span><textarea id="goal-why" rows="2" bind:value={draft.why}></textarea></label>
  <div class="row">
    <button type="button" class="quiet" onclick={oncancel}>Cancel</button>
    <button class="primary" disabled={!draft.title.trim()}>Save</button>
  </div>
</form>

<style>
  form { display: grid; gap: 14px; grid-template-columns: minmax(0, 1fr); }
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
</style>
