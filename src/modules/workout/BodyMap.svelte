<script lang="ts">
  import { app } from '../../app/state.svelte.ts';
  import { LEVELS, muscleRecovery, type Level } from '../../core/recovery-map.ts';
  import { MUSCLES, type Muscle } from '../../core/training.ts';

  /** Front and back figures, each muscle colored by how recovered it is. `compact` is the smaller version for Today. */
  let { compact = false }: { compact?: boolean } = $props();
  const recovery = $derived(muscleRecovery(app.workouts, app.library, app.now));
  const fill = (m: Muscle) => LEVELS[recovery[m].level].color;
  const name = (m: string) => m[0].toUpperCase() + m.slice(1);
  /** The muscles at each level, for the list under the figures (and for screen readers). */
  const groups = $derived(
    (Object.keys(LEVELS) as Level[])
      .map((level) => ({ level, muscles: MUSCLES.filter((m) => recovery[m].level === level) }))
      .filter((g) => g.muscles.length),
  );
  const when = (m: Muscle) => {
    const at = recovery[m].readyAt;
    if (at === null) return '';
    const hours = Math.max(1, Math.round((at - app.now) / 3_600_000));
    return hours < 24 ? `about ${hours} h` : `about ${Math.round(hours / 24)} ${Math.round(hours / 24) === 1 ? 'day' : 'days'}`;
  };

  // Simple, made-up shapes: [muscle, kind, ...numbers]. Each is drawn on both sides of the body.
  type Shape = [Muscle, 'e', number, number, number, number] | [Muscle, 'r', number, number, number, number, number];
  const FRONT: Shape[] = [
    ['shoulders', 'e', 33, 37, 7, 6], ['chest', 'r', 37, 32, 12.5, 14, 5], ['biceps', 'e', 28, 54, 4.5, 9],
    ['forearms', 'e', 25, 75, 4, 10], ['core', 'r', 41, 48, 9, 32, 4], ['quads', 'e', 43, 106, 7, 18], ['calves', 'e', 43, 146, 4.5, 12],
  ];
  const BACK: Shape[] = [
    ['shoulders', 'e', 33, 37, 7, 6], ['back', 'r', 37, 32, 12.5, 30, 5], ['triceps', 'e', 28, 54, 4.5, 9],
    ['forearms', 'e', 25, 75, 4, 10], ['glutes', 'e', 44, 88, 7, 8], ['hamstrings', 'e', 43, 113, 6.5, 14], ['calves', 'e', 43, 146, 5.5, 12],
  ];
</script>

{#snippet figure(shapes: Shape[], label: string)}
  <figure>
    <svg viewBox="0 0 100 172" aria-hidden="true">
      <g class="body">
        <circle cx="50" cy="14" r="9" />
        <rect x="45" y="22" width="10" height="7" rx="2" />
        <path d="M30 30 h40 l-4 54 h-32 z" />
        <rect x="35" y="84" width="30" height="80" rx="8" />
        <rect x="20" y="31" width="11" height="56" rx="5.5" /><rect x="69" y="31" width="11" height="56" rx="5.5" />
        <circle cx="23" cy="89" r="3.5" /><circle cx="77" cy="89" r="3.5" />
      </g>
      {#each shapes as s, i (i)}
        {#each [false, true] as mirror (mirror)}
          {@const x = mirror ? 100 - s[2] - (s[1] === 'r' ? s[4] : 0) : s[2]}
          {#if s[1] === 'e'}
            <ellipse cx={x} cy={s[3]} rx={s[4]} ry={s[5]} fill={fill(s[0])} />
          {:else}
            <rect x={x} y={s[3]} width={s[4]} height={s[5]} rx={s[6]} fill={fill(s[0])} />
          {/if}
        {/each}
      {/each}
    </svg>
    <figcaption class="muted small">{label}</figcaption>
  </figure>
{/snippet}

<div class="map" class:compact>
  {@render figure(FRONT, 'Front')}
  {@render figure(BACK, 'Back')}
</div>
<ul class="key" aria-label="Muscle recovery">
  {#each groups as g (g.level)}
    <li>
      <span class="dot" style:background={LEVELS[g.level].color} aria-hidden="true"></span>
      <span><b>{LEVELS[g.level].label}:</b> {g.muscles.map((m) => (compact || g.level === 'ready' ? name(m) : `${name(m)} (ready in ${when(m)})`)).join(', ')}</span>
    </li>
  {/each}
</ul>

<style>
  .map { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; max-width: 320px; margin: 0 auto; }
  .compact { max-width: 220px; }
  figure { margin: 0; text-align: center; }
  svg { width: 100%; height: auto; display: block; }
  .body { fill: var(--bg); stroke: var(--line, #334155); stroke-width: 1; }
  ellipse, rect { stroke: rgb(0 0 0 / 0.35); stroke-width: 0.6; }
  .body rect { stroke: var(--line, #334155); }
  .key { list-style: none; padding: 0; margin: 12px 0 0; display: grid; gap: 6px; font-size: 15px; }
  .key li { display: flex; gap: 8px; align-items: baseline; }
  .dot { flex: none; width: 10px; height: 10px; border-radius: 50%; transform: translateY(1px); }
</style>
