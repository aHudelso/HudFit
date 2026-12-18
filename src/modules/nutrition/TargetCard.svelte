<script lang="ts">
  import Jargon from '../../app/Jargon.svelte';
  import Term from '../../app/Term.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { localIso } from '../../core/dates.ts';
  import { PHASES } from '../../core/goals.ts';
  import { macroText, type Macros } from '../../core/food.ts';
  import { takesGlp1, whySuggested, type SuggestedTargets } from '../../core/nutrition.ts';
  import { keepTargets, offeredTargets, today } from './day.svelte.ts';

  let error = $state('');
  let saving = $state(false);
  let feet = $state<number | null>(null);
  let inches = $state<number | null>(null);
  let birthDate = $state('');
  let sex = $state<'male' | 'female' | ''>('');
  let weight = $state<number | null>(null);

  const now = $derived(app.targets);
  const offer = $derived(offeredTargets());
  const missing = $derived('missing' in app.suggestion ? app.suggestion.missing : []);
  const need = (what: string) => missing.includes(what);
  const canAsk = $derived(missing.length > 0 && missing.every((m) => ['height', 'birth date', 'sex', 'weight'].includes(m)));
  const why = (s: SuggestedTargets) => whySuggested(s, app.goals.phase, app.habits.trend?.perWeekLb ?? null);
  const glp1 = $derived(takesGlp1(app.facts));
  /** HudFit's own numbers, for anyone who'd like to see them next to Claude's. */
  const other = $derived(app.targetsFrom !== 'suggestion' && 'trainingDay' in app.suggestion && now?.trainingDay?.kcal !== app.suggestion.trainingDay.kcal ? app.suggestion : null);
  const healthOnFile = $derived(!!app.facts.health?.conditions?.length || !!app.facts.health?.medications?.length);

  async function run(task: () => Promise<void>) {
    error = '';
    saving = true;
    try {
      await task();
    } catch {
      error = "It couldn't be saved. Please try again.";
    }
    saving = false;
  }
  const use = ({ trainingDay, restDay }: SuggestedTargets) => run(() => app.updateSettings({ nutritionTargets: { trainingDay, restDay, setAt: localIso() } }));
  function backToClaude() {
    if ('trainingDay' in app.suggestion) keepTargets(app.suggestion.trainingDay.kcal);
    return run(() => app.updateSettings({ nutritionTargets: undefined }));
  }

  function saveBody(e: SubmitEvent) {
    e.preventDefault();
    const heightIn = (feet ?? 0) * 12 + (inches ?? 0);
    if (need('height') && (heightIn < 48 || heightIn > 90)) return void (error = 'Check your height.');
    if (need('birth date') && (!birthDate || birthDate >= today() || birthDate < '1900-01-01')) return void (error = 'Check your birth date.');
    if (need('sex') && !sex) return void (error = 'Choose one for sex. The formula needs it.');
    if (need('weight') && !(weight && weight >= 70 && weight <= 700)) return void (error = 'Check your weight.');
    const body = { ...app.settings?.body, ...(need('height') ? { heightIn } : {}), ...(need('birth date') ? { birthDate } : {}), ...(need('sex') && sex ? { sex } : {}) };
    const lb = need('weight') ? weight : null;
    void run(async () => {
      if (Object.keys(body).length) await app.updateSettings({ body });
      if (lb) await app.log('weighin', { weightLb: lb });
    });
  }
</script>

{#snippet health()}
  {#if glp1}
    <p class="small muted">Your medication can lower your appetite, so eat protein first, and don't force the rest. Tell your prescriber if you can't keep food down or lose weight very fast.</p>
  {:else if healthOnFile}
    <p class="small muted">These don't consider your medications or health conditions. If you're not sure, ask {app.assistant} first.</p>
  {/if}
{/snippet}
{#snippet rows(t: { trainingDay: Macros | null; restDay: Macros | null })}
  <dl>
    {#if t.trainingDay}<dt class="muted">Training day</dt><dd>{macroText(t.trainingDay)}</dd>{/if}
    {#if t.restDay}<dt class="muted">Rest day</dt><dd>{macroText(t.restDay)}</dd>{/if}
  </dl>
{/snippet}

{#if offer && now}
  <section class="card">
    <h2>New suggested targets</h2>
    {@render rows(offer)}
    <p class="muted"><Jargon text={why(offer)} /></p>
    <details>
      <summary>Compare with your targets now</summary>
      {@render rows(now)}
    </details>
    {@render health()}
    <button class="primary" disabled={saving} onclick={() => use(offer)}>Use these</button>
    <button class="quiet" disabled={saving} onclick={() => keepTargets(offer.trainingDay.kcal)}>Keep mine</button>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
  </section>
{:else if now}
  <section class="card">
    <h2>{app.targetsFrom === 'suggestion' ? 'Suggested targets' : 'Your targets'}</h2>
    {@render rows(now)}
    {#if app.targetsFrom === 'claude' && now.whyThisFits}
      <p class="muted"><Jargon text={now.whyThisFits} /></p>
    {:else if app.targetsFrom === 'phone' && now.updatedAt}
      <p class="muted">You chose these on {new Date(now.updatedAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}. HudFit offers new ones when something important changes.</p>
    {:else if app.targetsFrom === 'suggestion' && 'trainingDay' in app.suggestion}
      <p class="muted"><Jargon text={why(app.suggestion)} /></p>
    {/if}
    {#if app.targetsFrom !== 'claude'}
      <p class="small muted">{app.goals.phase ? `Your phase is ${PHASES[app.goals.phase].toLowerCase()}.` : 'To lose or gain weight, choose a phase under More → Goals.'} These are estimates, not medical advice.</p>
    {/if}
    {#if app.targetsFrom !== 'claude' || glp1}{@render health()}{/if}
    {#if other}
      <details>
        <summary>See HudFit's suggestion</summary>
        {@render rows(other)}
        <p class="muted"><Jargon text={why(other)} /></p>
        <button class="quiet" disabled={saving} onclick={() => use(other)}>Use these</button>
      </details>
    {/if}
    {#if app.targetsFrom === 'phone' && (app.claudeTargets?.trainingDay || app.claudeTargets?.restDay)}<button class="quiet" disabled={saving} onclick={backToClaude}>Go back to Claude's targets</button>{/if}
    {#if error}<p class="error" role="alert">{error}</p>{/if}
  </section>
{:else if canAsk}
  <form class="card" onsubmit={saveBody}>
    <div>
      <h2>Get suggested targets</h2>
      <p class="muted">HudFit needs this to suggest calories and <Term term="Macros" text="macros" />. It's saved only in your private repo.</p>
    </div>
    {#if need('height')}
      <div class="two">
        <label>Height (feet)<input type="number" inputmode="numeric" min="4" max="7" bind:value={feet} /></label>
        <label>Inches<input type="number" inputmode="decimal" min="0" max="11.9" step="any" bind:value={inches} /></label>
      </div>
    {/if}
    {#if need('birth date')}<label>Birth date<input type="date" bind:value={birthDate} /></label>{/if}
    {#if need('sex')}
      <label>Sex<select bind:value={sex}><option value="">Choose</option><option value="male">Male</option><option value="female">Female</option></select></label>
    {/if}
    {#if need('weight')}<label>Weight (lb)<input type="number" inputmode="decimal" step="any" bind:value={weight} /></label>{/if}
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <button class="primary" disabled={saving}>Suggest my targets</button>
  </form>
{:else}
  <section class="card">
    <h2>Your targets</h2>
    {#if app.claudeTargets?.whyThisFits}<p class="muted"><Jargon text={app.claudeTargets.whyThisFits} /></p>{/if}
    <p class="muted">{missing.length ? 'HudFit only suggests targets for adults.' : 'care' in app.suggestion && app.suggestion.care ? `Your bio lists ${app.suggestion.care}, which affects what's safe for you to eat, so HudFit won't guess.` : 'Claude has turned off suggestions for health reasons.'} Please ask your doctor or a dietitian. If that's a mistake, tell Claude in <a href="#/about">About me</a>, then sync.</p>
  </section>
{/if}

<style>
  dl { margin: 0; }
  dt { font-size: 14px; }
  dd { margin: 0; font-weight: 600; }
  dd + dt { margin-top: 8px; }
  details[open] { display: grid; gap: 10px; }
  summary { color: var(--accent); min-height: 44px; display: flex; align-items: center; cursor: pointer; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
</style>
