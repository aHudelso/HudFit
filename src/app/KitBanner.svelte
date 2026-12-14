<script lang="ts">
  import { app } from './state.svelte.ts';

  /** Installs HudFit's latest instructions for Claude in the data repo. Shown at the top of every screen until it's done. */
  let installing = $state(false);
  let error = $state('');

  async function install() {
    installing = true;
    error = '';
    try {
      await app.updateKit();
    } catch {
      error = "That didn't work. Check your connection and try again.";
    }
    installing = false;
  }
</script>

{#if app.kitOutdated}
  <button class="banner" onclick={install} disabled={installing || app.busy}>
    {installing ? `Installing ${app.assistant}'s new instructions…` : `New ${app.assistant} instructions. Tap to install.`}
  </button>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
{/if}

<style>
  .banner { width: 100%; }
</style>
