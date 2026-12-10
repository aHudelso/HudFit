<script lang="ts">
  let { on }: { on: 'goals' | 'about' } = $props();
</script>

<div class="tabs">
  <a href="#/goals" class:on={on === 'goals'} aria-current={on === 'goals' ? 'page' : undefined}>Goals</a>
  <a href="#/about" class:on={on === 'about'} aria-current={on === 'about' ? 'page' : undefined}>About me</a>
</div>

<style>
  .tabs { display: grid; grid-template-columns: 1fr 1fr; background: var(--surface); border-radius: 12px; padding: 4px; }
  a { min-height: 44px; display: grid; place-items: center; border-radius: 9px; color: var(--muted); font-weight: 600; text-decoration: none; }
  a.on { background: var(--accent-soft); color: var(--ink); }
</style>
