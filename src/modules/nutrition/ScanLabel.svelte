<script lang="ts">
  import { app } from '../../app/state.svelte.ts';
  import { macroText, normalize, scale, type MacroKey, type Macros, type MealItem } from '../../core/food.ts';
  import { ulid } from '../../core/ids.ts';
  import { addsUp } from '../../core/label.ts';
  import { photoPath } from '../../core/sync.ts';
  import { num } from '../../core/workout.ts';
  import { isDate, today } from './day.svelte.ts';
  import { openPhoto, readPhoto, savedCopy } from './scan.ts';

  let { param }: { param: string } = $props();

  const FIELDS: [MacroKey, string][] = [['kcal', 'Calories'], ['proteinG', 'Protein (g)'], ['carbsG', 'Carbs (g)'], ['fatG', 'Fat (g)']];
  const blank = (): Record<MacroKey, string> => ({ kcal: '', proteinG: '', carbsG: '', fatG: '' });

  let preview = $state('');
  let photo = $state('');
  let reading = $state(false);
  let result = $state<'all' | 'some' | 'none' | null>(null);
  let name = $state('');
  let servings = $state('1');
  let servingSize = $state('');
  let facts = $state(blank());
  let favorite = $state(false);
  let saving = $state(false);
  let error = $state('');

  const eaten = $derived(num(servings) || null);
  const per = $derived.by((): Macros | null => {
    const [kcal, proteinG, carbsG, fatG] = FIELDS.map(([key]) => num(facts[key]));
    return kcal === null || proteinG === null || carbsG === null || fatG === null ? null : { kcal, proteinG, carbsG, fatG };
  });
  const total = $derived(per && eaten ? scale(per, eaten) : null);

  let job: AbortController | null = null;
  $effect(() => () => {
    job?.abort();
    URL.revokeObjectURL(preview);
  });

  async function choose(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = ''; // so the same photo can be chosen again
    if (!file) return;
    job?.abort();
    const mine = (job = new AbortController());
    URL.revokeObjectURL(preview);
    [preview, photo, result, error, reading] = [URL.createObjectURL(file), '', null, '', true];
    let img: HTMLImageElement;
    try {
      img = await openPhoto(preview);
      if (mine.signal.aborted) return;
      photo = savedCopy(img);
    } catch {
      if (mine.signal.aborted) return;
      [preview, reading, error] = ['', false, "That photo couldn't be opened. Please try another one."];
      return;
    }
    facts = blank();
    servingSize = '';
    try {
      const found = await readPhoto(img, mine.signal);
      if (mine.signal.aborted) return;
      // Anything typed in the meantime wins.
      for (const [key] of FIELDS) if (!facts[key] && found.macros[key] !== undefined) facts[key] = String(found.macros[key]);
      servingSize ||= found.servingSize ?? '';
      const count = Object.keys(found.macros).length;
      result = count === 4 ? 'all' : count ? 'some' : 'none';
    } catch {
      if (mine.signal.aborted) return;
      result = 'none';
    }
    reading = false;
  }

  async function save(status: 'eaten' | 'planned') {
    const date = isDate(param) ? param : today();
    const title = name.trim();
    if (!eaten) return void (error = 'Enter how many servings you ate.');
    const saveFavorite = favorite && !!title && !!per;
    if (saveFavorite && app.foodIndex.get(normalize(title))?.source === 'library') return void (error = `You already have a food called “${title}”. Choose another name, or don't save it as a favorite.`);
    saving = true;
    error = '';
    const id = ulid(), path = photoPath(date), size = servingSize.trim();
    const items: MealItem[] | null = total && [{ name: title || 'Scanned label', amount: { quantity: eaten, unit: 'portion', portionName: 'serving' }, macros: total }];
    try {
      await app.log('meal', {
        id, date, status, ...(title ? { description: title } : {}), ...(items ? { items } : {}),
        photos: [path], label: { servings: eaten, ...(size ? { servingSize: size } : {}) },
      }, [{ path, base64: photo }]);
    } catch {
      error = "It couldn't be saved. Please try again.";
      saving = false;
      return;
    }
    let next = `#/nutrition/${date}`;
    try {
      if (saveFavorite) await app.log('favorite', { mealId: id, alias: title });
    } catch {
      next = `#/meal/${id}`; // the meal is saved, and they can try the favorite again there
    }
    location.replace(next);
  }
</script>

<section class="card">
  {#if preview}
    <img src={preview} alt="Your nutrition label" />
  {:else}
    <p>Take a photo of the <b>Nutrition Facts</b> label.</p>
    <p class="muted small">Hold it flat, in good light, and fill the photo with just the label.</p>
  {/if}
  <label class="button" class:primary={!preview}>
    {preview ? 'Use a different photo' : 'Take or choose a photo'}
    <input type="file" accept="image/*" onchange={choose} />
  </label>
</section>

{#if photo}
  <section class="card">
    <label>What is it? <span class="muted small">Optional, such as “granola bar”</span><input bind:value={name} maxlength="60" autocomplete="off" /></label>
    <label>Servings you ate<input bind:value={servings} inputmode="decimal" autocomplete="off" /></label>
    {#if servingSize}<p class="muted small">One serving is {servingSize}.</p>{/if}
  </section>

  <section class="card">
    <h2>In one serving</h2>
    <p class="muted" aria-live="polite">
      {#if reading}Reading the label… You can type the numbers instead of waiting.
      {:else if result === 'all'}Check these against the label, and fix any that are wrong.
      {:else if result === 'some'}HudFit could read only some of it. Check these, and fill in the rest.
      {:else}HudFit couldn't read this label. Try a closer photo, or type the numbers.{/if}
    </p>
    <div class="row">
      {#each FIELDS as [key, label] (key)}
        <label>{label}<input bind:value={facts[key]} inputmode="decimal" autocomplete="off" /></label>
      {/each}
    </div>
    {#if per && !addsUp(per)}<p class="warn">These don't quite add up, so one may be misread. Check them against the label.</p>{/if}
    {#if total}
      <p><b>For {eaten} {eaten === 1 ? 'serving' : 'servings'}</b><br /><span class="muted">{macroText(total)}</span></p>
    {:else if !per}
      <p class="muted small">Without all four, {app.assistant} will count this from your photo at the next sync.</p>
    {/if}
    {#if per && name.trim()}
      <label class="check"><input type="checkbox" bind:checked={favorite} /> Save “{name.trim()}” as a favorite</label>
    {/if}
    <div class="row">
      <button class="quiet" onclick={() => save('planned')} disabled={saving}>Plan it</button>
      <button class="primary" onclick={() => save('eaten')} disabled={saving}>I ate this</button>
    </div>
  </section>
{/if}
{#if error}<p class="error" role="alert">{error}</p>{/if}

<style>
  img { width: 100%; max-height: 40vh; object-fit: contain; border-radius: 10px; background: var(--bg); }
  .button { position: relative; overflow: hidden; }
  .button.primary { background: var(--accent-strong); color: #fff; }
  .button input { position: absolute; inset: 0; opacity: 0; cursor: pointer; padding: 0; }
  .button:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }
  .row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; }
  .row label { align-content: end; }
  .warn { color: var(--warn); }
  .check { display: flex; align-items: center; gap: 10px; min-height: 44px; overflow-wrap: anywhere; }
  .check input { flex: none; width: 22px; height: 22px; min-height: 0; padding: 0; appearance: auto; -webkit-appearance: auto; accent-color: var(--accent-strong); }
</style>
