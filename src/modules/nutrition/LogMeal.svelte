<script lang="ts">
  import { app } from '../../app/state.svelte.ts';
  import { amountText, macroText, recognize, sumItems } from '../../core/food.ts';
  import { photoPath } from '../../core/sync.ts';
  import { num } from '../../core/workout.ts';
  import { openPhoto, savedCopy } from './scan.ts';

  /** Enough to show a plate from a few sides, without filling the phone while offline. */
  const MAX_PHOTOS = 6;

  let { date }: { date: string } = $props();

  let text = $state('');
  let eatingOut = $state(false);
  let kcal = $state('');
  let protein = $state('');
  let askClaude = $state(false);
  let saving = $state(false);
  let error = $state('');
  /** Photos of the meal: a preview to show, and a smaller copy to upload. */
  let photos = $state<{ url: string; base64: string }[]>([]);
  let choosing = $state(false);
  let adding = $state(false);

  const found = $derived(recognize(text, app.foodIndex));
  // Claude counts a meal with photos, so it can look at them.
  const items = $derived(askClaude || photos.length ? null : found);

  $effect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)));

  async function addPhotos(e: Event & { currentTarget: HTMLInputElement }) {
    const files = [...(e.currentTarget.files ?? [])];
    e.currentTarget.value = ''; // so the same photo can be chosen again
    choosing = false;
    error = '';
    adding = true;
    for (const file of files) {
      if (photos.length >= MAX_PHOTOS) {
        error = `That's the most for one meal: ${MAX_PHOTOS} photos.`;
        break;
      }
      const url = URL.createObjectURL(file);
      try {
        photos.push({ url, base64: savedCopy(await openPhoto(url)) });
      } catch {
        URL.revokeObjectURL(url);
        error = "A photo couldn't be opened. Please try another one.";
      }
    }
    adding = false;
  }

  function removePhoto(i: number) {
    URL.revokeObjectURL(photos[i].url);
    photos.splice(i, 1);
  }

  /** The user only guesses calories and protein, so split the rest evenly between carbs and fat. */
  function estimate() {
    const k = num(kcal);
    if (!k) return undefined;
    const p = Math.min(num(protein) ?? (k * 0.2) / 4, k / 4);
    const rest = (k - p * 4) / 2;
    return { kcal: Math.round(k), proteinG: Math.round(p), carbsG: Math.round(rest / 4), fatG: Math.round(rest / 9) };
  }

  async function save(status: 'eaten' | 'planned') {
    // A photo alone isn't enough: Claude needs words too.
    if (!text.trim()) return void (error = 'Add a short description first.');
    const guess = items ? undefined : estimate();
    const files = photos.map((p) => ({ path: photoPath(date), base64: p.base64 }));
    saving = true;
    error = '';
    try {
      await app.log('meal', {
        date, status, description: text.trim(), ...(items ? { items } : {}), ...(guess ? { estimate: guess } : {}), ...(eatingOut ? { eatingOut: true } : {}),
        ...(files.length ? { photos: files.map((f) => f.path) } : {}),
      }, files);
      photos.forEach((p) => URL.revokeObjectURL(p.url));
      [text, kcal, protein, eatingOut, askClaude, photos] = ['', '', '', false, false, []];
    } catch {
      error = "It couldn't be saved. Please try again.";
    }
    saving = false;
  }
</script>

<section class="card">
  <h2>Log a meal</h2>
  <div class="describe">
    <label for="meal-text">What did you eat?</label>
    <button class="camera" class:on={choosing} onclick={() => (choosing = !choosing)} aria-expanded={choosing} aria-controls="meal-photo-menu" aria-label="Add a photo" disabled={adding}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
    </button>
  </div>
  {#if choosing}
    <div class="menu" id="meal-photo-menu">
      <label class="button quiet">Take photo<input type="file" accept="image/*" capture="environment" onchange={addPhotos} /></label>
      <label class="button quiet">Choose from library<input type="file" accept="image/*" multiple onchange={addPhotos} /></label>
    </div>
  {/if}
  <textarea id="meal-text" bind:value={text} rows="2" placeholder="2 eggs and a banana"></textarea>
  {#if photos.length || adding}
    <ul class="thumbs" aria-label="Photos of this meal">
      {#each photos as p, i (p.url)}
        <li>
          <img src={p.url} alt="Photo {i + 1} of this meal" />
          <button class="remove" onclick={() => removePhoto(i)} aria-label="Remove photo {i + 1}">×</button>
        </li>
      {/each}
      {#if adding}<li class="muted small loading">Adding…</li>{/if}
    </ul>
  {/if}
  {#if photos.length && !text.trim()}
    <p class="muted small">Add a short description too, such as "chicken stir-fry, about 2 cups". A photo alone isn't enough to log a meal.</p>
  {:else if items}
    <p><b>Counts right away:</b> {items.map((i) => `${i.name} (${amountText(i.amount)})`).join(', ')}<br /><span class="muted">{macroText(sumItems(items))}</span></p>
    <button class="quiet" onclick={() => (askClaude = true)}>Not right? Let Claude count it</button>
  {:else if text.trim()}
    <p class="muted small">Claude will count this{photos.length ? ', using your photos,' : ''} at your next sync. If you know roughly what's in it, add an estimate for now.</p>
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
  {:else if !photos.length}
    <a class="button quiet" href="#/label/{date}">Scan a nutrition label</a>
    <div class="row">
      <a class="button quiet" href="#/add/{date}">Quick add</a>
      <a class="button quiet" href="#/portions">Portions</a>
    </div>
  {/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</section>

<style>
  .describe { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .camera { width: 44px; min-height: 44px; padding: 0; flex: none; border-radius: 50%; background: var(--bg); color: var(--accent); }
  .camera.on { background: var(--accent-soft); }
  .camera svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; }
  .menu { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; }
  .menu .button { position: relative; overflow: hidden; padding: 0 8px; text-align: center; }
  .menu input { position: absolute; inset: 0; opacity: 0; cursor: pointer; padding: 0; }
  .thumbs { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
  .thumbs li { position: relative; width: 72px; height: 72px; }
  .thumbs img { width: 100%; height: 100%; object-fit: cover; border-radius: 10px; display: block; }
  .remove { position: absolute; top: -8px; right: -8px; width: 28px; min-height: 28px; padding: 0; border-radius: 50%; background: var(--surface); border: 1px solid var(--line); color: var(--ink); font-size: 18px; line-height: 1; }
  .loading { display: grid; place-items: center; border-radius: 10px; background: var(--bg); }
  .row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; }
  .check { display: flex; align-items: center; gap: 10px; min-height: 44px; }
  .check input { width: 22px; height: 22px; min-height: 0; padding: 0; appearance: auto; -webkit-appearance: auto; accent-color: var(--accent-strong); }
</style>
