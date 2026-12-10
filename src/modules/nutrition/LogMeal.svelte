<script lang="ts">
  import { app } from '../../app/state.svelte.ts';
  import { amountText, macroText, recognize, sumItems } from '../../core/food.ts';
  import { num } from '../../core/workout.ts';

  let { date }: { date: string } = $props();

  let text = $state('');
  let eatingOut = $state(false);
  let kcal = $state('');
  let protein = $state('');
  let askClaude = $state(false);
  let saving = $state(false);
  let error = $state('');

  const found = $derived(recognize(text, app.foodIndex));
  const items = $derived(askClaude ? null : found);

  /** The user only guesses calories and protein, so split the rest evenly between carbs and fat. */
  function estimate() {
    const k = num(kcal);
    if (!k) return undefined;
    const p = Math.min(num(protein) ?? (k * 0.2) / 4, k / 4);
    const rest = (k - p * 4) / 2;
    return { kcal: Math.round(k), proteinG: Math.round(p), carbsG: Math.round(rest / 4), fatG: Math.round(rest / 9) };
  }

  async function save(status: 'eaten' | 'planned') {
    const guess = items ? undefined : estimate();
    saving = true;
    error = '';
    try {
      await app.log('meal', { date, status, description: text.trim(), ...(items ? { items } : {}), ...(guess ? { estimate: guess } : {}), ...(eatingOut ? { eatingOut: true } : {}) });
      [text, kcal, protein, eatingOut, askClaude] = ['', '', '', false, false];
    } catch {
      error = "It couldn't be saved. Please try again.";
    }
    saving = false;
  }
</script>

<section class="card">
  <h2>Log a meal</h2>
  <label>What did you eat?<textarea bind:value={text} rows="2" placeholder="2 eggs and a banana"></textarea></label>
  {#if items}
    <p><b>Counts right away:</b> {items.map((i) => `${i.name} (${amountText(i.amount)})`).join(', ')}<br /><span class="muted">{macroText(sumItems(items))}</span></p>
    <button class="quiet" onclick={() => (askClaude = true)}>Not right? Let Claude count it</button>
  {:else if text.trim()}
    <p class="muted small">Claude will count this at your next sync. If you know roughly what's in it, add an estimate for now.</p>
    <div class="row">
      <label>Calories<input bind:value={kcal} inputmode="numeric" placeholder="Optional" autocomplete="off" /></label>
      <label>Protein (g)<input bind:value={protein} inputmode="numeric" placeholder="Optional" autocomplete="off" /></label>
    </div>
  {/if}
  {#if text.trim()}
    <label class="check"><input type="checkbox" bind:checked={eatingOut} /> Eating out</label>
    <div class="row">
      <button class="quiet" onclick={() => save('planned')} disabled={saving}>Plan it</button>
      <button class="primary" onclick={() => save('eaten')} disabled={saving}>I ate this</button>
    </div>
  {:else}
    <a class="button quiet" href="#/label/{date}">Scan a nutrition label</a>
    <div class="row">
      <a class="button quiet" href="#/add/{date}">Quick add</a>
      <a class="button quiet" href="#/portions">Portions</a>
    </div>
  {/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</section>

<style>
  .row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; }
  .check { display: flex; align-items: center; gap: 10px; min-height: 44px; }
  .check input { width: 22px; height: 22px; min-height: 0; padding: 0; appearance: auto; -webkit-appearance: auto; accent-color: var(--accent-strong); }
</style>
