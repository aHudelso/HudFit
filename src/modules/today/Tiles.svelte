<script lang="ts">
  /** A row of numbers with labels. Empty ones are left out. */
  let { tiles }: { tiles: ({ label: string; value: string; about?: string } | null)[] } = $props();
</script>

<dl>
  {#each tiles.filter((t) => t !== null) as t (t.label)}
    <div>
      <dt class="muted small">{t.label}</dt>
      <dd><b>{t.value}</b>{#if t.about}<span class="muted small">{t.about}</span>{/if}</dd>
    </div>
  {/each}
</dl>

<style>
  dl { margin: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  div { background: var(--bg); border-radius: 12px; padding: 10px 12px; min-width: 0; overflow-wrap: anywhere; }
  dd { margin: 0; display: grid; }
  b { font-size: 19px; line-height: 1.3; }
</style>
