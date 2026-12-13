<script lang="ts">
  import { ago } from '../core/dates.ts';
  import { app } from './state.svelte.ts';

  const waiting = $derived(app.pending ? `${app.pending} ${app.pending === 1 ? 'item' : 'items'} waiting to upload` : '');
  const text = $derived(
    app.preview ? 'Preview · nothing uploads'
    : app.busy ? 'Updating…'
    : app.problem ? 'Upload problem'
    : app.offline ? (waiting ? `Offline · ${waiting}` : 'Offline')
    : waiting || (app.lastSync ? `Up to date · ${ago(app.lastSync, app.now)}` : 'Not updated yet'),
  );
</script>

<button class="chip" class:bad={app.problem} onclick={() => app.syncNow()} disabled={app.busy} aria-live="polite">
  <span class="dot" class:ok={!app.preview && !app.problem && !app.offline && !app.pending}></span>{text}
</button>

<style>
  .chip { justify-self: start; display: inline-flex; align-items: center; gap: 8px; background: var(--surface); color: var(--muted); font-size: 14px; font-weight: 500; border-radius: 99px; padding: 0 16px; min-height: 44px; }
  .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--warn); }
  .dot.ok { background: var(--good); }
  .bad { color: var(--warn); }
</style>
