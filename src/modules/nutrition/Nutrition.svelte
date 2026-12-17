<script lang="ts">
  import Fold from '../../app/Fold.svelte';
  import Photos from '../../app/Photos.svelte';
  import StatusChip from '../../app/StatusChip.svelte';
  import DaySummary from './DaySummary.svelte';
  import GapCard from './GapCard.svelte';
  import LogMeal from './LogMeal.svelte';
  import Overview from './Overview.svelte';
  import SyncFood from './SyncFood.svelte';
  import TargetCard from './TargetCard.svelte';
  import CoachBox from '../inbox/CoachBox.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { macroText, type Macros } from '../../core/food.ts';
  import { addDays, mealName, type MealView } from '../../core/nutrition.ts';
  import { isDate, nutritionDay, offeredTargets, today } from './day.svelte.ts';

  interface Idea { title: string; description?: string; date?: string; meal?: string; eatingOut?: boolean; macros?: Macros }

  let { param }: { param: string } = $props();

  const now = $derived(today());
  const date = $derived(isDate(param) ? param : now);
  const day = $derived(nutritionDay(date));
  const eaten = $derived(day.meals.filter((m) => m.meal.status === 'eaten'));
  const planned = $derived(day.meals.filter((m) => m.meal.status === 'planned'));
  const ideas = $derived((app.json<{ ideas?: Idea[] }>('plans/meal-ideas.json')?.ideas ?? []).filter((i) => i?.title && (i.date ? i.date === date : date >= now)).slice(0, 5));
  const heading = $derived(
    date === now ? 'Today' : date === addDays(now, -1) ? 'Yesterday' : date === addDays(now, 1) ? 'Tomorrow'
    : new Date(`${date}T12:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
  );
  /** Something about targets to decide or fill in, so show it near the top. */
  const needsYou = $derived(!!offeredTargets() || !app.targets);
  let error = $state('');

  async function save(fields: Record<string, unknown>) {
    error = '';
    try {
      await app.log('meal', fields);
    } catch {
      error = "It couldn't be saved. Please try again.";
    }
  }
  const planIdea = (i: Idea) => save({ date, status: 'planned', description: i.title, ...(i.macros ? { estimate: i.macros } : {}), ...(i.eatingOut ? { eatingOut: true } : {}) });
  function ate({ meal, items }: MealView) {
    const { description, estimate, eatingOut, tags, photos, label } = meal;
    void save({ date: meal.date, status: 'eaten', replaces: meal.id, description, ...(items.length ? { items } : { estimate }), eatingOut, tags, photos, label });
  }
</script>

{#snippet row(m: MealView)}
  <a class="meal" href="#/meal/{m.meal.id}">
    <span class="name">{mealName(m)}</span>
    <span class="muted small">{m.macros ? macroText(m.macros) : 'Pending'}{m.from === 'estimate' ? ' (estimate)' : ''}</span>
  </a>
  {#if m.meal.photos?.length}<div class="pics"><Photos paths={m.meal.photos} small label="Meal photo" /></div>{/if}
{/snippet}

<div class="days">
  <a class="button" href="#/nutrition/{addDays(date, -1)}" aria-label="Previous day">‹</a>
  <b>{heading}</b>
  <a class="button" href="#/nutrition/{addDays(date, 1)}" aria-label="Next day">›</a>
</div>

<section class="card"><DaySummary {date} /></section>
{#if date === now}<Overview />{/if}
{#if date === now && needsYou}<TargetCard />{/if}
<LogMeal {date} />

{#if planned.length}
  <section class="card">
    <h2>Planned</h2>
    {#each planned as m (m.meal.id)}
      {@render row(m)}
      <button class="quiet" onclick={() => ate(m)}>I ate this</button>
    {/each}
  </section>
{/if}
<section class="card">
  <h2>Meals</h2>
  {#each eaten as m (m.meal.id)}{@render row(m)}{:else}<p class="muted">Nothing logged.</p>{/each}
</section>
{#if error}<p class="error" role="alert">{error}</p>{/if}

<SyncFood />

{#if date === now}<GapCard />{/if}
{#if date !== now || !needsYou}<TargetCard />{/if}
{#if ideas.length}
  <Fold id="ideas" title="Meal ideas" start={false}>
    {#each ideas as i, n (n)}
      <div class="idea">
        <b>{i.title}</b>
        {#if i.description}<p class="muted">{i.description}</p>{/if}
        {#if i.macros}<p class="muted small">{macroText(i.macros)}</p>{/if}
        <button class="quiet" onclick={() => planIdea(i)}>Plan it</button>
      </div>
    {/each}
  </Fold>
{/if}
<CoachBox from="nutrition" placeholder="A question about food, or a change to your targets…" />
<StatusChip />

<style>
  .days { display: grid; grid-template-columns: 56px 1fr 56px; align-items: center; text-align: center; }
  .days .button { padding: 0; font-size: 24px; }
  .pics { padding: 6px 0 4px; }
  .meal { display: grid; gap: 2px; color: var(--ink); text-decoration: none; padding: 10px 0 2px; border-top: 1px solid var(--line); overflow-wrap: anywhere; }
  .name { font-weight: 600; }
  .idea { display: grid; gap: 6px; border-top: 1px solid var(--line); padding-top: 10px; overflow-wrap: anywhere; }
</style>
