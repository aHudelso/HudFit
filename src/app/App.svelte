<script lang="ts">
  import type { Component } from 'svelte';
  import Doc from '../modules/help/Doc.svelte';
  import Export from '../modules/more/Export.svelte';
  import Inbox from '../modules/inbox/Inbox.svelte';
  import Coach from '../modules/inbox/Coach.svelte';
  import Progress from '../modules/progress/Progress.svelte';
  import More from '../modules/more/More.svelte';
  import Settings from '../modules/more/Settings.svelte';
  import Week from '../modules/schedule/Week.svelte';
  import Today from '../modules/today/Today.svelte';
  import AboutMe from '../modules/goals/AboutMe.svelte';
  import Goals from '../modules/goals/Goals.svelte';
  import Questionnaire from '../modules/goals/Questionnaire.svelte';
  import Meal from '../modules/nutrition/Meal.svelte';
  import Nutrition from '../modules/nutrition/Nutrition.svelte';
  import Portions from '../modules/nutrition/Portions.svelte';
  import ScanLabel from '../modules/nutrition/ScanLabel.svelte';
  import QuickAdd from '../modules/nutrition/QuickAdd.svelte';
  import ExerciseHistory from '../modules/workout/ExerciseHistory.svelte';
  import Notebook from '../modules/workout/Notebook.svelte';
  import PastWorkout from '../modules/workout/PastWorkout.svelte';
  import Training from '../modules/workout/Training.svelte';
  import Workout from '../modules/workout/Workout.svelte';
  import GlossarySheet from './GlossarySheet.svelte';
  import Toast from './Toast.svelte';
  import KitBanner from './KitBanner.svelte';
  import PreviewBar from './PreviewBar.svelte';
  import Setup from './Setup.svelte';
  import { app } from './state.svelte.ts';
  import { update } from './update.svelte.ts';

  interface Page { title: string; view: Component<any>; props?: Record<string, unknown>; tab: string; parent?: string }
  const pages: Record<string, Page> = {
    today: { title: 'Today', view: Today, tab: 'today' },
    week: { title: 'My week', view: Week, tab: 'today', parent: 'today' },
    workout: { title: 'Workout', view: Workout, tab: 'workout' },
    log: { title: 'Log workout', view: Notebook, tab: 'workout', parent: 'workout' },
    past: { title: 'Past workout', view: PastWorkout, tab: 'workout', parent: 'workout' },
    training: { title: 'Training', view: Training, tab: 'workout', parent: 'workout' },
    exercise: { title: 'Exercise history', view: ExerciseHistory, tab: 'workout', parent: 'workout' },
    nutrition: { title: 'Nutrition', view: Nutrition, tab: 'nutrition' },
    add: { title: 'Quick add', view: QuickAdd, tab: 'nutrition', parent: 'nutrition' },
    label: { title: 'Scan a label', view: ScanLabel, tab: 'nutrition', parent: 'nutrition' },
    portions: { title: 'Portions', view: Portions, tab: 'nutrition', parent: 'nutrition' },
    meal: { title: 'Meal', view: Meal, tab: 'nutrition', parent: 'nutrition' },
    goals: { title: 'Goals', view: Goals, tab: 'more' },
    about: { title: 'About me', view: AboutMe, tab: 'more' },
    questionnaire: { title: 'Tell {assistant} about you', view: Questionnaire, tab: 'more', parent: 'about' },
    more: { title: 'More', view: More, tab: 'more' },
    inbox: { title: '{assistant} inbox', view: Inbox, tab: 'more' },
    coach: { title: 'Coach inbox', view: Coach, tab: 'more' },
    progress: { title: 'Progress', view: Progress, tab: 'progress' },
    help: { title: 'Help', view: Doc, props: { doc: 'help' }, tab: 'more' },
    guide: { title: 'Setup guide', view: Doc, props: { doc: 'guide' }, tab: 'more' },
    science: { title: 'Science', view: Doc, props: { doc: 'science' }, tab: 'more' },
    settings: { title: 'Settings', view: Settings, tab: 'more' },
    export: { title: 'Export my data', view: Export, tab: 'more' },
    setup: { title: 'Connect', view: Setup, tab: 'more' },
  };
  const tabs = [
    { id: 'today', label: 'Today', icon: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z' },
    { id: 'workout', label: 'Workout', icon: 'M7 7v10M4 9v6M17 7v10M20 9v6M7 12h10' },
    { id: 'nutrition', label: 'Nutrition', icon: 'M8 4v6a2 2 0 0 1-4 0V4M6 4v16M18 20v-6h-3V8c0-3 1.5-4 3-4z' },
    { id: 'progress', label: 'Progress', icon: 'M4 20h16M7 16v-5M12 16V6M17 16v-8' },
    { id: 'more', label: 'More', icon: 'M5 12h.01M12 12h.01M19 12h.01' },
  ];

  function decode(s: string): string {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  }
  const parts = () => location.hash.replace(/^#\/?/, '').split('/');
  let route = $state(parts()[0]);
  let param = $state(decode(parts()[1] ?? ''));
  const helping = $derived(!app.connected && (route === 'help' || route === 'guide'));
  const id = $derived(app.connected || helping ? (route in pages ? route : 'today') : 'setup');
  const page = $derived(pages[id]);
  const View = $derived(page.view);
  const back = $derived(helping ? 'setup' : !app.connected ? '' : (page.parent ?? (page.tab === 'more' && id !== 'more' ? 'more' : '')));

  /** Once the keyboard is up, scroll a text box into the space above it, so you can see what you type. */
  function showField(e: FocusEvent) {
    const el = e.target;
    if (!(el instanceof HTMLTextAreaElement)) return;
    setTimeout(() => { if (document.activeElement === el) el.scrollIntoView({ block: 'nearest' }); }, 350);
  }

  function onHash() {
    route = parts()[0];
    param = decode(parts()[1] ?? '');
    scrollTo(0, 0);
  }
</script>

<svelte:window onhashchange={onHash} onfocusin={showField} />
<GlossarySheet />
<Toast />

{#if app.ready}
  <header>
    {#if back}<a class="back" href="#/{back}" aria-label="Back">‹</a>{/if}
    <h1>{id === 'setup' && !app.connected ? 'HudFit' : page.title.replace('{assistant}', app.assistant)}</h1>
  </header>
  <main class:tabbed={app.connected}>
    {#if update.ready}
      <button class="banner" onclick={() => update.apply()}>A new version is ready. Tap to update.</button>
    {/if}
    <KitBanner />
    <PreviewBar />
    {#if app.storageError}
      <p class="card warn">HudFit can't save on this device. Turn off Private Browsing, then reopen the app.</p>
    {:else}
      {#key `${id}/${param}`}<View {...page.props} {param} />{/key}
    {/if}
  </main>
  {#if app.connected}
    <nav class="tabbar" aria-label="Tabs">
      {#each tabs as t (t.id)}
        <a href="#/{t.id}" class:on={page.tab === t.id} aria-current={page.tab === t.id ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.icon} /></svg>
          {t.label}
        </a>
      {/each}
    </nav>
  {/if}
{/if}

<style>
  header { display: flex; align-items: center; gap: 4px; max-width: 640px; margin: 0 auto; padding: calc(env(safe-area-inset-top) + 18px) 16px 6px; }
  /* Keeps pages from scrolling behind the clock at the top of the iPhone's screen. */
  header::before { content: ''; position: fixed; inset: 0 0 auto; height: env(safe-area-inset-top); background: var(--bg); z-index: 2; }
  .back { color: var(--accent); font-size: 38px; line-height: 1; width: 44px; height: 44px; margin-left: -14px; text-align: center; text-decoration: none; }
  main { max-width: 640px; margin: 0 auto; padding: 10px 16px calc(env(safe-area-inset-bottom) + 32px); display: grid; gap: 14px; grid-template-columns: minmax(0, 1fr); }
  main.tabbed { padding-bottom: calc(env(safe-area-inset-bottom) + 100px); }
  nav { z-index: 2; position: fixed; inset: auto 0 0; display: grid; grid-template-columns: repeat(5, 1fr); background: var(--bar); border-top: 1px solid var(--line); padding: 6px 4px calc(env(safe-area-inset-bottom) + 4px); }
  nav a { display: grid; justify-items: center; gap: 2px; min-height: 48px; align-content: center; color: var(--muted); font-size: 12px; text-decoration: none; }
  nav a.on { color: var(--accent); }
  nav svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  nav a:last-child svg { stroke-width: 4; }
  .banner { width: 100%; }
</style>
