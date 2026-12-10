<script lang="ts">
  import type { Macros } from '../../core/food.ts';
  import type { DayTotals } from '../../core/nutrition.ts';

  let { totals, target }: { totals: DayTotals; target: Macros | null } = $props();

  const RINGS = [
    { key: 'kcal', label: 'Calories', unit: '' },
    { key: 'proteinG', label: 'Protein', unit: ' g' },
    { key: 'carbsG', label: 'Carbs', unit: ' g' },
    { key: 'fatG', label: 'Fat', unit: ' g' },
  ] as const;

  const share = (n: number, of: number | undefined) => (of ? Math.max(0, Math.min(100, (n / of) * 100)) : 0);
  /** Short dashes from one point on the ring to another, for amounts that are only a guess. */
  function dashes(from: number, to: number): string {
    const parts = [0, from];
    for (let at = from; at < to; at += 3) parts.push(Math.min(1.6, to - at), 1.4);
    return [...parts, 0, 100].join(' ');
  }
</script>

<div class="rings">
  {#each RINGS as r, i (r.key)}
    {@const goal = target?.[r.key]}
    {@const total = Math.round(totals.total[r.key])}
    {@const solid = share(totals.solid[r.key], goal)}
    {@const all = share(totals.total[r.key], goal)}
    <div class="ring" style="--ring: var(--ring-{i + 1})">
      <svg viewBox="0 0 40 40" role="img" aria-label="{r.label}: {total}{goal ? ` of ${Math.round(goal)}` : ''}{r.unit}">
        <circle class="track" cx="20" cy="20" r="17.5" />
        {#if solid > 0}<circle class="bar" cx="20" cy="20" r="17.5" pathLength="100" stroke-dasharray="{solid} 100" />{/if}
        {#if all > solid}<circle class="bar" cx="20" cy="20" r="17.5" pathLength="100" stroke-dasharray={dashes(solid, all)} />{/if}
        <text x="20" y="20">{total.toLocaleString()}</text>
      </svg>
      <b>{r.label}</b>
      <span class="muted">{goal ? `of ${Math.round(goal).toLocaleString()}${r.unit}` : r.unit ? 'grams' : 'kcal'}</span>
    </div>
  {/each}
</div>

<style>
  /* Checked for color blindness against the card background. Labels carry the meaning too. */
  .rings { --ring-1: #338ced; --ring-2: #e76624; --ring-3: #00a888; --ring-4: #d28e05; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
  .ring { display: grid; justify-items: center; font-size: 13px; line-height: 1.35; text-align: center; }
  svg { width: 100%; max-width: 88px; margin-bottom: 4px; }
  circle { fill: none; stroke-width: 4; }
  .track { stroke: var(--line); }
  .bar { stroke: var(--ring); transform: rotate(-90deg); transform-origin: center; }
  text { fill: var(--ink); font-size: 10px; font-weight: 700; text-anchor: middle; dominant-baseline: central; }
</style>
