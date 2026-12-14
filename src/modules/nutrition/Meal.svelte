<script lang="ts">
  import StatusChip from '../../app/StatusChip.svelte';
  import NewPhotos from '../../app/NewPhotos.svelte';
  import PhotoButton from '../../app/PhotoButton.svelte';
  import Photos from '../../app/Photos.svelte';
  import type { NewPhoto } from '../../app/photos.ts';
  import { photoPath } from '../../core/sync.ts';
  import ItemsEditor from './ItemsEditor.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { amountText, macroText, normalize, recognize, type MealItem } from '../../core/food.ts';
  import { ulid } from '../../core/ids.ts';
  import { mealName } from '../../core/nutrition.ts';
  import { num } from '../../core/workout.ts';

  let { param }: { param: string } = $props();
  const view = $derived(app.meals.find((m) => m.meal.id === param));

  let editing = $state(false);
  let items = $state.raw<MealItem[]>([]);
  let description = $state('');
  let date = $state('');
  let eatingOut = $state(false);
  let servings = $state('');
  let alias = $state('');
  let saving = $state(false);
  let error = $state('');
  /** While editing: the photos it already has, and new ones to add. */
  let kept = $state<string[]>([]);
  let added = $state<NewPhoto[]>([]);
  const MAX_PHOTOS = 6;
  $effect(() => () => added.forEach((p) => URL.revokeObjectURL(p.url)));

  const savedAs = $derived(app.entries('favorite').find((f) => f.mealId === param)?.alias as string | undefined);
  const SOURCES = $derived({ known: '', claude: `Counted by ${app.assistant}`, estimate: `Your estimate, until ${app.assistant} counts it`, pending: `${app.assistant} will count this at your next sync.` });

  function edit() {
    if (!view) return;
    items = view.items;
    description = view.meal.description ?? '';
    date = view.meal.date;
    eatingOut = !!view.meal.eatingOut;
    servings = String(view.meal.label?.servings ?? '');
    kept = [...(view.meal.photos ?? [])];
    added = [];
    editing = true;
  }

  /** Saves a new version of this meal, which replaces the old one. */
  async function replace(fields: Record<string, unknown>, files: { path: string; base64: string }[] = []) {
    const { id: replaces, loggedAt, date, status, tags, photos, label, eatingOut, description, estimate } = view!.meal;
    const id = ulid();
    saving = true;
    error = '';
    try {
      const all = { loggedAt, date, status, tags, photos, label, eatingOut, description, ...(view!.items.length ? { items: view!.items } : { estimate }), ...fields, id, replaces };
      await app.log('meal', JSON.parse(JSON.stringify(all)), files);
      added = [];
      location.replace(`#/meal/${id}`);
    } catch {
      error = "It couldn't be saved. Please try again.";
    }
    saving = false;
  }
  async function save() {
    const text = description.trim();
    const { label } = view!.meal;
    const files = added.map((p) => ({ path: photoPath(date || view!.meal.date), base64: p.base64 }));
    const photos = [...kept, ...files.map((f) => f.path)];
    // New photos go to Claude to count, unless the user listed the foods themselves.
    const foods = items.length ? items : label || files.length ? null : recognize(text, app.foodIndex);
    const eaten = num(servings);
    if (label && !foods && !eaten) return void (error = 'Enter how many servings you ate.');
    if (photos.length && !label && !text) return void (error = 'Add a short description too. A photo alone isn\'t enough.');
    if (!text && !foods && !photos.length) return void (error = 'Add a description or a food.');
    if (!date) return void (error = 'Choose a day.');
    // The old estimate only still fits if the description didn't change.
    const estimate = !foods && text === view!.meal.description ? view!.meal.estimate : undefined;
    await replace({ description: text || undefined, items: foods ?? undefined, estimate, date, eatingOut: eatingOut || undefined, label: label && { ...label, servings: eaten || label.servings }, photos: photos.length ? photos : undefined }, files);
  }
  async function remove() {
    if (!confirm('Delete this meal?')) return;
    try {
      const day = view!.meal.date;
      await app.log('meal', { replaces: param, deleted: true, date: day });
      location.replace(`#/nutrition/${day}`);
    } catch {
      error = "It couldn't be deleted. Please try again.";
    }
  }
  async function favorite() {
    error = '';
    const name = alias.trim();
    if (app.foodIndex.get(normalize(name))?.source === 'library') return void (error = `You already have a food called “${name}”. Choose another name.`);
    try {
      await app.log('favorite', { mealId: param, alias: name });
    } catch {
      error = "It couldn't be saved. Please try again.";
    }
  }
</script>

{#if !view}
  <p class="card">That meal isn't here anymore.</p>
{:else if editing}
  <section class="card">
    <div class="describe">
      <label for="meal-description">Description</label>
      <PhotoButton room={MAX_PHOTOS - kept.length - added.length} label="Add photos of this meal" onadd={(p) => added.push(...p)} />
    </div>
    <textarea id="meal-description" bind:value={description} rows="2"></textarea>
    {#if kept.length}
      <ul class="kept" aria-label="Saved photos">
        {#each kept as p, i (p)}
          <li><Photos paths={[p]} label="Meal photo" /><button class="remove" onclick={() => kept.splice(i, 1)} aria-label="Remove saved photo {i + 1}">×</button></li>
        {/each}
      </ul>
    {/if}
    <NewPhotos bind:photos={added} label="New photo" />
    {#if view.meal.label && !items.length}<label>Servings you ate<input bind:value={servings} inputmode="decimal" autocomplete="off" /></label>{/if}
    <label>Day<input type="date" bind:value={date} /></label>
    <label class="check"><input type="checkbox" bind:checked={eatingOut} /> Eating out</label>
  </section>
  <section class="card">
    <h2>Foods</h2>
    <p class="muted small">{items.length ? `To have ${app.assistant} count this meal again, remove every food.` : `Optional. Without any, ${app.assistant} counts the meal from its ${view.meal.label ? 'label' : 'description'}.`}</p>
    <ItemsEditor bind:items />
  </section>
  <div class="row">
    <button class="quiet" onclick={() => (editing = false)}>Cancel</button>
    <button class="primary" onclick={save} disabled={saving}>Save</button>
  </div>
{:else}
  <p class="muted">{new Date(`${view.meal.date}T12:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}{view.meal.status === 'planned' ? ' · Planned' : ''}{view.meal.eatingOut ? ' · Eating out' : ''}</p>
  <section class="card">
    <h2>{mealName(view)}</h2>
    {#if view.macros}<p>{macroText(view.macros)}</p>{/if}
    {#if SOURCES[view.from]}<p class="muted small">{SOURCES[view.from]}{view.from === 'claude' && view.confidence === 'low' ? ' (rough guess)' : ''}</p>{/if}
    {#if view.meal.photos?.length}<Photos paths={view.meal.photos} label="Meal photo" />{/if}
    {#if view.meal.label && !view.items.length}<p class="muted">{view.meal.label.servings} {view.meal.label.servings === 1 ? 'serving' : 'servings'}, from the label you photographed.</p>{/if}
    {#if view.note}<p class="muted">{view.note}</p>{/if}
    {#if view.items.length}
      <ul>
        {#each view.items as x, i (i)}
          <li><b>{x.name}</b>{x.amount ? `: ${amountText(x.amount)}` : ''}<br /><span class="muted small">{macroText(x.macros)}</span></li>
        {/each}
      </ul>
    {/if}
  </section>
  {#if view.meal.status === 'planned'}<button class="primary" onclick={() => replace({ status: 'eaten', loggedAt: undefined })} disabled={saving}>I ate this</button>{/if}
  <button class="quiet" onclick={edit}>Change this meal</button>
  {#if savedAs}
    <p class="muted">Saved as “{savedAs}”. Type that when you log a meal.</p>
  {:else if view.macros}
    <section class="card">
      <h2>Save as a favorite</h2>
      <p class="muted">Give it a name you'd type, such as “usual shake”. Next time, it counts right away.</p>
      <label>Name<input bind:value={alias} maxlength="60" autocomplete="off" autocapitalize="off" /></label>
      <button class="quiet" onclick={favorite} disabled={!alias.trim()}>Save favorite</button>
    </section>
  {/if}
  <StatusChip />
  <button class="danger" onclick={remove}>Delete meal</button>
{/if}
{#if error}<p class="error" role="alert">{error}</p>{/if}

<style>
  .describe { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .kept { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
  .kept li { position: relative; }
  .remove { position: absolute; top: -8px; right: -8px; width: 28px; min-height: 28px; padding: 0; border-radius: 50%; background: var(--surface); border: 1px solid var(--line); color: var(--ink); font-size: 18px; line-height: 1; }
  .row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; }
  .check { display: flex; align-items: center; gap: 10px; min-height: 44px; }
  .check input { width: 22px; height: 22px; min-height: 0; padding: 0; appearance: auto; -webkit-appearance: auto; accent-color: var(--accent-strong); }
  h2, p, li { overflow-wrap: anywhere; }
  ul { list-style: none; padding: 0; display: grid; gap: 8px; }
</style>
