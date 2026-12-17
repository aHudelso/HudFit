<script lang="ts">
  import StatusChip from '../../app/StatusChip.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { localDate } from '../../core/dates.ts';
  import { GOAL_TYPES, moveGoal, PHASES, saveGoal, setPhase, setStatus, type Goal, type GoalStatus, type Phase } from '../../core/goals.ts';
  import GoalForm from './GoalForm.svelte';
  import GoalTabs from './GoalTabs.svelte';
  import CoachBox from '../inbox/CoachBox.svelte';

  interface Progress { suggestedPhase?: { phase: Phase; why: string }; goals: { goalId: string; summary: string }[] }

  const active = $derived(app.goals.goals.filter((g) => g.status === 'active'));
  const past = $derived(app.goals.goals.filter((g) => g.status !== 'active'));
  const progress = $derived(app.json<Progress>('coach/goal-progress.json'));
  const suggested = $derived(progress?.suggestedPhase?.phase !== app.goals.phase ? progress?.suggestedPhase : undefined);
  const summary = (id: string) => progress?.goals?.find((g) => g.goalId === id)?.summary;

  let editing = $state<string | null>(null); // a goal's ID, or 'new'
  let error = $state('');

  async function change(fn: Parameters<typeof app.updateGoals>[0]): Promise<boolean> {
    error = '';
    try {
      await app.updateGoals(fn);
      return true;
    } catch {
      error = "That couldn't be saved. Please try again.";
      return false;
    }
  }
  const pickPhase = (p: Phase) => change((f) => setPhase(f, p, localDate()));
  async function save(goal: Goal) {
    if (await change((f) => saveGoal(f, goal))) editing = null;
  }
  async function mark(id: string, status: GoalStatus) {
    if (await change((f) => setStatus(f, id, status))) editing = null;
  }

  // Dragging slides the rows with CSS, and the new order is saved when you let go.
  let list = $state<HTMLElement>();
  let drag = $state<{ id: string; from: number; to: number; startY: number; dy: number; boxes: { top: number; height: number }[] } | null>(null);

  function grab(e: PointerEvent, id: string, from: number) {
    if (editing || active.length < 2) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const boxes = [...list!.children].map((c) => c.getBoundingClientRect()).map(({ top, height }) => ({ top, height }));
    drag = { id, from, to: from, startY: e.clientY, dy: 0, boxes };
  }
  function slide(e: PointerEvent) {
    if (!drag) return;
    const dy = e.clientY - drag.startY;
    const me = drag.boxes[drag.from];
    const middle = me.top + me.height / 2 + dy;
    const to = drag.boxes.filter((b, i) => i !== drag!.from && b.top + b.height / 2 < middle).length;
    drag = { ...drag, dy, to };
  }
  async function drop() {
    const d = drag;
    if (d && d.to !== d.from) await change((f) => moveGoal(f, d.id, d.to));
    drag = null;
  }
  function shift(i: number): string | undefined {
    if (!drag) return;
    if (i === drag.from) return `translateY(${drag.dy}px)`;
    const step = drag.boxes[drag.from].height + 10;
    if (drag.from < i && i <= drag.to) return `translateY(${-step}px)`;
    if (drag.to <= i && i < drag.from) return `translateY(${step}px)`;
  }
  function arrows(e: KeyboardEvent, id: string, i: number) {
    const by = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!by) return;
    e.preventDefault();
    void change((f) => moveGoal(f, id, Math.max(0, i + by)));
  }
  const day = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
</script>

<GoalTabs on="goals" />

<section class="card">
  <h2>Phase</h2>
  <div class="phases">
    {#each Object.entries(PHASES) as [id, label] (id)}
      <button class:on={app.goals.phase === id} aria-pressed={app.goals.phase === id} onclick={() => pickPhase(id as Phase)}>{label}</button>
    {/each}
  </div>
  {#if suggested}
    <p class="muted">{app.assistant} suggests <b>{PHASES[suggested.phase]?.toLowerCase()}</b>: {suggested.why}</p>
  {:else if !app.goals.phase}
    <p class="muted">Cutting loses fat, bulking builds muscle, and maintaining stays the same. Not sure? {app.assistant} can suggest one at your next sync.</p>
  {/if}
</section>

{#if error}<p class="error" role="alert">{error}</p>{/if}

{#if active.length > 1}<p class="muted small">Most important first. Drag the handle to reorder.</p>{/if}
<div class="goals" bind:this={list}>
  {#each active as g, i (g.id)}
    <article class="card" class:lifted={drag?.id === g.id} class:sliding={drag && drag.id !== g.id} style:transform={shift(i)}>
      {#if editing === g.id}
        <GoalForm goal={g} onsave={save} oncancel={() => (editing = null)} />
        <div class="row">
          <button class="quiet" onclick={() => mark(g.id, 'achieved')}>Achieved</button>
          <button class="quiet" onclick={() => mark(g.id, 'archived')}>Archive</button>
        </div>
      {:else}
        <div class="goal">
          <span class="rank">{i + 1}</span>
          <button class="open" onclick={() => (editing = g.id)} aria-label="Edit {g.title}">
            <b>{g.title}</b>
            <span class="muted small">{GOAL_TYPES[g.type]}{g.target ? ` · ${g.target}` : ''}{g.targetDate ? ` · by ${day(g.targetDate)}` : ''}</span>
            {#if summary(g.id)}<span class="small">{summary(g.id)}</span>{/if}
          </button>
          {#if active.length > 1}
            <button class="handle" aria-label="Reorder {g.title}. Use the arrow keys." onpointerdown={(e) => grab(e, g.id, i)} onpointermove={slide} onpointerup={drop} onpointercancel={() => (drag = null)} onkeydown={(e) => arrows(e, g.id, i)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h14M5 15h14" /></svg>
            </button>
          {/if}
        </div>
      {/if}
    </article>
  {/each}
</div>

{#if editing === 'new'}
  <div class="card"><GoalForm onsave={save} oncancel={() => (editing = null)} /></div>
{:else}
  <button class="primary" onclick={() => (editing = 'new')}>Add a goal</button>
{/if}

{#if past.length}
  <details>
    <summary>Past goals ({past.length})</summary>
    {#each past as g (g.id)}
      <div class="past">
        <span><b>{g.title}</b><br /><span class="muted small">{g.status === 'achieved' ? 'Achieved' : 'Archived'}</span></span>
        <button class="quiet" onclick={() => mark(g.id, 'active')}>Restore</button>
      </div>
    {/each}
  </details>
{/if}
<CoachBox from="goals" placeholder="A question about your goals, or help setting one…" />
<StatusChip />

<style>
  .phases { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .phases button { padding: 0 4px; background: var(--bg); color: var(--muted); font-size: 15px; }
  .phases button.on { background: var(--accent-strong); color: #fff; }
  .goals { display: grid; gap: 10px; grid-template-columns: minmax(0, 1fr); }
  .goals:empty { display: none; }
  .goal { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 12px; }
  .rank { color: var(--accent); font-weight: 700; font-size: 20px; min-width: 18px; text-align: center; }
  .open { background: none; padding: 0; display: grid; gap: 2px; justify-items: start; justify-content: stretch; text-align: left; font-weight: 400; overflow-wrap: anywhere; }
  .handle { touch-action: none; background: none; padding: 0; width: 44px; margin-right: -8px; color: var(--muted); cursor: grab; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
  .handle svg { width: 24px; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
  .lifted { position: relative; z-index: 1; background: var(--accent-soft); }
  .sliding { transition: transform 0.15s; }
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  summary { color: var(--muted); padding: 12px 0; }
  .past { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 8px 0; border-top: 1px solid var(--line); overflow-wrap: anywhere; }
</style>
