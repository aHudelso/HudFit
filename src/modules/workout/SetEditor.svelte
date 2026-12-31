<script lang="ts">
  import { untrack } from 'svelte';
  import { num, setText, type DraftSet } from '../../core/workout.ts';

  /** `previous` is the last set done before this one, which the copy button fills in from. */
  let { set, previous, onsave, onremove }: { set: DraftSet; previous?: { n: number; set: DraftSet }; onsave: (s: DraftSet) => void; onremove: () => void } = $props();

  const start = untrack(() => $state.snapshot(set));
  let reps = $state(start.reps === null ? '' : String(start.reps));
  let weight = $state(start.weightLb === null ? '' : String(start.weightLb));
  let warmup = $state(start.warmup);
  let note = $state(start.note);

  const r = $derived(num(reps));
  // A blank weight means bodyweight.
  const w = $derived(weight.trim() ? num(weight) : 0);
  const ok = $derived(r !== null && r >= 1 && r <= 1000 && Number.isInteger(r) && w !== null && w <= 5000);

  const step = (n: number | null, by: number) => String(Math.max(0, (n ?? 0) + by));
  /** Fills in the last set's reps and weight. Nothing is saved until Set done. */
  function copy() {
    if (!previous) return;
    reps = previous.set.reps === null ? '' : String(previous.set.reps);
    weight = previous.set.weightLb ? String(previous.set.weightLb) : '';
  }
  function submit(e: SubmitEvent) {
    e.preventDefault();
    if (ok) onsave({ reps: r, weightLb: w, warmup, note, done: true });
  }
</script>

<form onsubmit={submit}>
  {#if previous}
    <button type="button" class="quiet copy" onclick={copy}>Same as set {previous.n}: {setText(previous.set)}</button>
  {/if}
  <div class="field">
    <label for="set-reps">Reps</label>
    <button type="button" aria-label="One fewer rep" onclick={() => (reps = step(r, -1))}>−</button>
    <input id="set-reps" inputmode="numeric" autocomplete="off" bind:value={reps} />
    <button type="button" aria-label="One more rep" onclick={() => (reps = step(r, 1))}>+</button>
  </div>
  <div class="field">
    <label for="set-weight">Weight (lb)</label>
    <button type="button" aria-label="5 pounds less" onclick={() => (weight = step(w, -5))}>−</button>
    <input id="set-weight" inputmode="decimal" autocomplete="off" placeholder="BW" bind:value={weight} />
    <button type="button" aria-label="5 pounds more" onclick={() => (weight = step(w, 5))}>+</button>
  </div>
  <input id="set-note" aria-label="Note on this set" placeholder="Note (optional)" autocomplete="off" bind:value={note} />
  <label class="check"><input id="set-warmup" type="checkbox" bind:checked={warmup} /> Warm-up, don't count it</label>
  <div class="row">
    <button type="button" class="danger" onclick={onremove}>Remove</button>
    <button class="primary" disabled={!ok}>Set done</button>
  </div>
</form>

<style>
  form { display: grid; gap: 10px; grid-template-columns: minmax(0, 1fr); background: var(--bg); border-radius: 12px; padding: 12px; }
  .field { display: grid; grid-template-columns: minmax(0, 1fr) 48px 76px 48px; gap: 6px; align-items: center; }
  .field button { padding: 0; font-size: 22px; }
  .field input { text-align: center; padding: 11px 4px; font-size: 18px; font-weight: 600; }
  .check { display: flex; align-items: center; gap: 10px; min-height: 44px; font-weight: 400; }
  .check input { width: 24px; height: 24px; min-height: 0; -webkit-appearance: auto; appearance: auto; accent-color: var(--accent); }
  .copy { justify-self: start; min-height: 40px; padding: 0 14px; font-size: 15px; }
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
</style>
