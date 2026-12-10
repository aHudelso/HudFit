<script lang="ts">
  let { phase, text }: { phase: number; text: string } = $props();
</script>

<div class="card">
  <p>{text}</p>
  <p class="muted">Coming in Phase {phase}.</p>
</div>
