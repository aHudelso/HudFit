<script lang="ts">
  import type { Point } from '../../core/progress.ts';

  /**
   * A small line or bar chart for one measure over time. Tap or drag across it to read a value.
   * `line` adds a second line, such as a trend, drawn over the points.
   */
  let { points, kind = 'line', unit = '', label, line, lineLabel, zero = kind === 'bar' }: {
    points: Point[]; kind?: 'line' | 'bar'; unit?: string; label: string;
    line?: Point[]; lineLabel?: string; zero?: boolean;
  } = $props();

  const W = 320, H = 150, L = 40, R = 8, T = 10, B = 22;
  const dates = $derived([...new Set([...points, ...(line ?? [])].map((p) => p.date))].sort());
  const values = $derived([...points, ...(line ?? [])].map((p) => p.value));
  const range = $derived.by(() => {
    let lo = zero ? 0 : Math.min(...values), hi = Math.max(...values);
    if (lo === hi) { lo -= lo ? Math.abs(lo) * 0.05 : 1; hi += hi ? Math.abs(hi) * 0.05 : 1; }
    const pad = zero ? 0 : (hi - lo) * 0.1;
    return { lo: zero ? 0 : lo - pad, hi: hi + (hi - lo) * 0.05 };
  });
  const step = $derived(kind === 'bar' ? (W - L - R) / Math.max(points.length, 1) : 0);
  const x = (date: string) => {
    if (kind === 'bar') return L + (points.findIndex((p) => p.date === date) + 0.5) * step;
    if (dates.length < 2) return (L + W - R) / 2;
    const a = Date.parse(dates[0]), b = Date.parse(dates[dates.length - 1]);
    return L + ((Date.parse(date) - a) / (b - a)) * (W - L - R);
  };
  const y = (v: number) => T + (1 - (v - range.lo) / (range.hi - range.lo)) * (H - T - B);
  const ticks = $derived([range.lo, (range.lo + range.hi) / 2, range.hi]);
  const num = (v: number) => (Math.abs(v) >= 10000 ? `${Math.round(v / 1000)}k` : Math.abs(v) >= 100 ? String(Math.round(v)) : String(Math.round(v * 10) / 10));
  const short = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const path = (ps: Point[]) => ps.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join('');

  /** A bar with rounded top corners, sitting on zero. */
  function bar(p: Point) {
    const top = y(p.value), base = y(0), w = Math.max(step - 6, 8), r = Math.min(4, (base - top) / 2);
    return `M${x(p.date) - w / 2},${base}V${top + r}q0,-${r} ${r},-${r}h${w - 2 * r}q${r},0 ${r},${r}V${base}Z`;
  }

  let picked = $state<string | null>(null);
  let svg = $state<SVGSVGElement>();
  function pick(e: PointerEvent) {
    if (!svg || !points.length) return;
    const box = svg.getBoundingClientRect();
    const at = ((e.clientX - box.left) / box.width) * W;
    picked = points.reduce((best, p) => (Math.abs(x(p.date) - at) < Math.abs(x(best.date) - at) ? p : best)).date;
  }
  const shown = $derived(points.find((p) => p.date === picked) ?? points[points.length - 1]);
  const shownLine = $derived(shown && line?.find((p) => p.date === shown.date));
</script>

{#if points.length}
  <p class="readout" aria-live="polite">
    <span class="muted small">{shown.date === points[points.length - 1].date && !picked ? 'Latest' : short(shown.date)}</span>
    <b>{shown.value.toLocaleString()}{unit ? ` ${unit}` : ''}</b>
    {#if shownLine && lineLabel}<span class="muted small">{lineLabel}: {shownLine.value.toLocaleString()}{unit ? ` ${unit}` : ''}</span>{/if}
  </p>
  <svg bind:this={svg} viewBox="0 0 {W} {H}" role="img" aria-label={label}
    onpointerdown={pick} onpointermove={(e) => e.buttons || e.pointerType === 'mouse' ? pick(e) : null} onpointerleave={(e) => { if (e.pointerType === 'mouse') picked = null; }}>
    {#each ticks as t (t)}
      <line class="grid" x1={L} x2={W - R} y1={y(t)} y2={y(t)} />
      <text class="axis" x={L - 6} y={y(t) + 4} text-anchor="end">{num(t)}</text>
    {/each}
    {#if kind === 'bar'}
      {#each points as p (p.date)}
        <path class="bar" class:on={p.date === shown.date} d={bar(p)} />
      {/each}
    {:else}
      <path class="line" class:faint={!!line} d={path(points)} />
      {#if line}<path class="trend" d={path(line)} />{/if}
      {#each points as p (p.date)}<circle class="dot" cx={x(p.date)} cy={y(p.value)} r={points.length > 30 ? 2.5 : 4} />{/each}
    {/if}
    {#if shown}
      <line class="cross" x1={x(shown.date)} x2={x(shown.date)} y1={T} y2={H - B} />
      {#if kind === 'line'}<circle class="mark" cx={x(shown.date)} cy={y(shown.value)} r="6" />{/if}
    {/if}
    <text class="axis" x={kind === 'bar' ? x(points[0].date) : L} y={H - 6} text-anchor={kind === 'bar' ? 'middle' : 'start'}>{short(points[0].date)}</text>
    {#if points.length > 1}<text class="axis" x={kind === 'bar' ? x(points[points.length - 1].date) : W - R} y={H - 6} text-anchor={kind === 'bar' ? 'middle' : 'end'}>{short(points[points.length - 1].date)}</text>{/if}
  </svg>
{/if}

<style>
  .readout { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 10px; margin: 0 0 4px; min-height: 24px; }
  svg { width: 100%; height: auto; display: block; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
  .grid { stroke: var(--line); stroke-width: 1; }
  .axis { fill: var(--muted); font-size: 11px; }
  .bar { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 1; }
  .bar.on { fill: var(--accent); }
  .line { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linejoin: round; }
  .line.faint { stroke: var(--line); stroke-width: 1; }
  .trend { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linejoin: round; }
  .dot { fill: var(--accent); stroke: var(--surface); stroke-width: 2; }
  .cross { stroke: var(--muted); stroke-width: 1; stroke-dasharray: 3 3; }
  .mark { fill: none; stroke: var(--ink); stroke-width: 2; }
</style>
