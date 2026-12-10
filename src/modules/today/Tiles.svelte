<script lang="ts">
  import Term from '../../app/Term.svelte';

  /** A row of numbers with labels. Empty ones are left out. `term` makes the label explain itself when tapped. */
  let { tiles, columns = 2 }: { columns?: number; tiles: ({ label: string; value: string; about?: string; term?: string } | null)[] } = $props();
</script>

<dl style:--columns={columns}>
  {#each tiles.filter((t) => t !== null) as t (t.label)}
    <div>
      <dt class="muted small">{#if t.term}<Term term={t.term} text={t.label} />{:else}{t.label}{/if}</dt>
      <dd><b>{t.value}</b>{#if t.about}<span class="muted small">{t.about}</span>{/if}</dd>
    </div>
  {/each}
</dl>

<style>
  dl { margin: 0; display: grid; grid-template-columns: repeat(var(--columns), minmax(0, 1fr)); gap: 10px; }
  div { background: var(--bg); border-radius: 12px; padding: 10px 12px; min-width: 0; overflow-wrap: anywhere; }
  dd { margin: 0; display: grid; }
  b { font-size: 19px; line-height: 1.3; }
</style>
