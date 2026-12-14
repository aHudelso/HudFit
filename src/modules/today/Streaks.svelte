<script lang="ts">
  import Tiles from './Tiles.svelte';
  import { app } from '../../app/state.svelte.ts';

  const s = $derived(app.streaks);
  const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  const tiles = $derived([
    s.workouts ? { label: 'Workouts', value: count(s.workouts.current, 'week'), about: s.workouts.thisWeek >= s.workouts.perWeek ? 'Done this week' : `${s.workouts.thisWeek} of ${s.workouts.perWeek} this week` } : null,
    s.protein ? { label: 'Protein', value: count(s.protein.current, 'day'), about: `Best: ${s.protein.best}` } : null,
    s.sleep ? { label: 'Sleep', value: count(s.sleep.current, 'night'), about: `Best: ${s.sleep.best}` } : null,
  ]);
  const rules = $derived([
    s.workouts ? `weeks with ${s.workouts.perWeek} or more workouts` : '',
    s.protein ? 'days near your protein target' : '',
    s.sleep ? 'nights with a sleep score of 80 or more, or over 8 hours of sleep' : '',
  ].filter(Boolean).join(', '));
</script>

{#if s.workouts || s.protein || s.sleep}
  <section class="card">
    <h2>Streaks</h2>
    <Tiles {tiles} columns={3} />
    <p class="muted small">In a row: {rules}.</p>
  </section>
{/if}
