<script lang="ts">
  import { app } from '../../app/state.svelte.ts';
  import { closeGap, ideaText, macroText, type FoodIdea } from '../../core/food.ts';
  import { minus } from '../../core/nutrition.ts';
  import { nutritionDay, today } from './day.svelte.ts';

  let error = $state('');
  const gap = $derived.by(() => {
    const day = nutritionDay(today());
    if (!day.left || !day.target) return null;
    const left = minus(day.left, day.planned);
    // Early on there's no gap yet, just a day of eating ahead.
    if (left.kcal > day.target.kcal * 0.6 && new Date(app.now).getHours() < 15) return null;
    if (left.kcal < 100) return null;
    const macro: 'proteinG' | 'carbsG' | null = left.proteinG >= 15 ? 'proteinG' : left.carbsG >= 40 ? 'carbsG' : null;
    if (!macro) return null;
    // Enough for one sitting.
    const need = Math.min(left[macro], macro === 'proteinG' ? 50 : 80);
    const { excluded = [], allergies = [], dislikes = [], likes = [] } = app.diet;
    const ideas = closeGap(app.foods, macro, need, left, { avoid: [...excluded, ...allergies, ...dislikes], like: likes });
    return ideas.length ? { need: left[macro], protein: macro === 'proteinG', ideas } : null;
  });

  async function plan(x: FoodIdea) {
    error = '';
    try {
      await app.log('meal', { status: 'planned', items: [x.item] });
      location.hash = '#/nutrition';
    } catch {
      error = "It couldn't be saved. Please try again.";
    }
  }
</script>

{#if gap}
  <section class="card">
    <h2>Close the gap</h2>
    <p class="muted">You have {Math.round(gap.need)} g of {gap.protein ? 'protein' : 'carbs'} to go. Tap one to add it to today's plan.</p>
    <div class="list">
      {#each gap.ideas as x (`${x.food.source}/${x.food.id}`)}
        <button onclick={() => plan(x)}><span><b>{x.food.name}</b>: {ideaText(x.quantity, x.unit, app.foodUnit)}<br /><span class="muted small">{macroText(x.item.macros)}</span></span></button>
      {/each}
    </div>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
  </section>
{/if}

<style>
  .list { display: grid; grid-template-columns: minmax(0, 1fr); }
  .list button { background: none; border-radius: 0; border-top: 1px solid var(--line); justify-content: start; text-align: left; padding: 10px 4px; font-weight: 400; overflow-wrap: anywhere; }
</style>
