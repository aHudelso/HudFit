import kitVersion from 'virtual:kit-version';
import { localDate, localIso } from '../core/dates.ts';
import { deleteDb, openDb, PREVIEW_DB, type Db, type LogEntry } from '../core/db.ts';
import { GitHub, GitHubError } from '../core/github.ts';
import type { GarminFiles } from '../core/garmin-files.ts';
import { ulid } from '../core/ids.ts';
import { readGoals, type GoalsFile } from '../core/goals.ts';
import { indexFoods, type Food } from '../core/food.ts';
import { cardio, isRun, recovery, withManual, type GarminDay, type Manual } from '../core/garmin.ts';
import { activeTargets, favoriteFoods, careReason, habits, isLocked, suggestTargets, viewMeal, worthChanging, type Body, type ChosenTargets, type Facts, type Favorite, type Meal, type Processed, type Targets, type Weighin } from '../core/nutrition.ts';
import { reference } from '../data/reference.ts';
import { current, isDone, lineage, workouts, workoutTitle, type Draft, type LibraryExercise, type PlanSession, type Rest, type Workout, type WorkoutPlan, type WorkoutTitle } from '../core/workout.ts';
import { collectData } from '../core/export.ts';
import { forCoach, inboxThreads, type InboxStatus } from '../core/inbox.ts';
import { streaks, type Night } from '../core/streaks.ts';
import { zip } from '../core/zip.ts';
import { sampleData } from '../core/sample.ts';
import { calendarChanges, type Calendar, type Schedule } from '../core/schedule.ts';
import type { Status } from '../core/training.ts';
import { learnRecovery, type SorenessReport } from '../core/recovery-map.ts';
import { mergeLibrary } from '../modules/workout/library.ts';
import { fetchFile, loadPhoto, logFolder, pull, push, saveFile, saveLog, setUpRepo, type LogType, type Photo, type SetupStep } from '../core/sync.ts';

export interface Connection { owner: string; repo: string; token: string | null; tokenExpires: string | null }

export interface Checkin extends LogEntry { when: 'morning' | 'evening' | 'weekly' | 'soreness'; text?: string; manual?: Manual; muscle?: string; soreness?: 'sore' | 'fresh' }

export interface Settings { schemaVersion: 1; timezone: string; weightUnit: 'lb' | 'kg'; foodUnit: 'g' | 'oz'; theme?: 'dark'; defaultRest?: Rest; assistantName?: string; body?: Body; nutritionTargets?: ChosenTargets }

export interface Question { id: string; text: string; why?: string; askedAt: string; status: string }

/** Everything the screens share. */
class AppState {
  ready = $state(false);
  conn = $state.raw<Connection | null>(null);
  /** Text of each file downloaded from the data repo, by path. */
  files = $state.raw<Record<string, string>>({});
  logs = $state.raw<LogEntry[]>([]);
  pending = $state(0);
  busy = $state(false);
  lastSync = $state<string | null>(null);
  problem = $state<string | null>(null);
  offline = $state(false);
  storageError = $state(false);
  /** Ticks every minute, so "5 min ago" stays right. */
  now = $state(Date.now());
  /** Showing made-up data before setup. Nothing typed in a preview is kept or uploaded. */
  preview = $state(false);
  /** Set when something the preview can't do was tapped, so the app can explain why. */
  tokenNeeded = $state(false);

  connected = $derived(!!this.conn?.token || this.preview);
  repoName = $derived(this.conn ? `${this.conn.owner}/${this.conn.repo}` : '');
  /** The workout being logged right now. */
  draft = $state<Draft | null>(null);
  workouts = $derived(workouts(this.entries('workout')));
  library = $derived(mergeLibrary(this.json<{ exercises?: LibraryExercise[] }>('libraries/exercises.json')?.exercises ?? []));
  workoutPlan = $derived.by(() => {
    const p = this.json<WorkoutPlan>('plans/workout-plan.json');
    return { ...p, sessions: p?.sessions ?? [] };
  });
  trainingStatus = $derived(this.json<{ status: Status; reason?: string; updatedAt?: string; deloadSuggested?: boolean }>('coach/training-status.json') ?? { status: 'not-enough-data' as Status });
  defaultRest = $derived<Rest>(this.json<{ defaultRest?: Rest }>('settings.json')?.defaultRest ?? 'medium');
  goals = $derived(readGoals(this.files['goals.json']));
  /** IDs of personal updates Claude has already worked into the bio. */
  handledUpdates = $derived(new Set(this.json<{ handledLogs?: { updates?: string[] } }>('sync-state.json')?.handledLogs?.updates ?? []));
  /** Claude's questions that haven't been answered, here or at a sync. */
  questions = $derived.by(() => {
    const answered = new Set(this.entries('update').map((u) => u.questionId));
    const all = this.json<{ questions?: Question[] }>('profile/questions.json')?.questions ?? [];
    return all.filter((q) => q.status === 'open' && !answered.has(q.id));
  });
  /** Conversations with Claude, newest first. */
  private threads = $derived(inboxThreads(this.everyEntry('inbox'), this.json<{ items?: InboxStatus[] }>('coach/inbox-status.json')?.items ?? []));
  /** App ideas, bugs and UI suggestions, plus older messages that weren't marked either way. */
  inbox = $derived(this.threads.filter((t) => !forCoach(t)));
  /** Conversations with the coach, from any screen. */
  coachThreads = $derived(this.threads.filter(forCoach));
  private allMeals = $derived(this.everyEntry('meal') as Meal[]);
  private processedMeals = $derived.by(() => {
    const found = Object.keys(this.files).filter((p) => p.startsWith('processed/meals/')).map((p) => this.json<Processed>(p));
    return new Map(found.filter((p): p is Processed => !!p?.logId).map((p) => [p.logId, p]));
  });
  /** Every meal, newest first, with its macros. */
  meals = $derived(current(this.allMeals).sort((a, b) => (a.loggedAt < b.loggedAt ? 1 : -1)).map((m) => viewMeal(m, this.processedMeals.get(m.id))));
  /** The user's own foods and favorites, then the built-in ones. */
  foods = $derived.by((): Food[] => {
    const own = (this.json<{ foods?: Food[] }>('libraries/foods.json')?.foods ?? []).filter((f) => f?.name && f.macros && f.per).map((f): Food => ({ ...f, source: 'library' }));
    const handled = new Set(this.json<{ handledLogs?: { favorites?: string[] } }>('sync-state.json')?.handledLogs?.favorites ?? []);
    const waiting = (this.entries('favorite') as Favorite[]).filter((f) => !handled.has(f.id));
    return [...own, ...favoriteFoods(waiting, this.allMeals, this.processedMeals, own), ...reference];
  });
  foodIndex = $derived(indexFoods(this.foods));
  settings = $derived(this.json<Settings>('settings.json'));
  /** What Claude knows, plus anything the user filled in here since. */
  facts = $derived.by((): Facts => {
    const f = this.json<Facts>('profile/facts.json') ?? {};
    return { ...f, body: { ...this.settings?.body, ...f.body } };
  });
  diet = $derived(this.facts.diet ?? {});
  /** How the user has been eating and weighing in lately. */
  habits = $derived.by(() => {
    const usual = this.facts.training?.daysPerWeek;
    return habits({
      meals: this.meals, weighins: this.entries('weighin') as Weighin[], workouts: this.workouts, sessions: this.workoutPlan.sessions,
      trainingDaysPerWeek: usual && (usual.min + usual.max) / 2,
    }, this.today);
  });
  claudeTargets = $derived(this.json<Targets>('plans/nutrition-targets.json'));
  private setTargets = $derived(activeTargets(this.claudeTargets, this.settings?.nutritionTargets, this.facts));
  /** Targets worked out on the phone from the latest numbers. They're only offered, unless nothing else is set. */
  suggestion = $derived.by((): ReturnType<typeof suggestTargets> | { care: string | null } => {
    const care = careReason(this.facts);
    if (care || isLocked(this.claudeTargets, this.facts)) return { care };
    const { trend, measured, perWeek } = this.habits;
    return suggestTargets(this.facts, trend?.nowLb ?? null, this.goals.phase, perWeek, this.today, measured, trend?.perWeekLb ?? null);
  });
  targets = $derived<Targets | null>(this.setTargets.targets ?? ('trainingDay' in this.suggestion ? this.suggestion : null));
  targetsFrom = $derived(this.setTargets.from ?? (this.targets ? 'suggestion' : null));
  /** A suggestion that's different enough to offer instead of the current targets. */
  newTargets = $derived.by(() => {
    const now = this.setTargets.targets, s = this.suggestion;
    // Targets with a lock that no longer applies can be replaced right away.
    const since = this.claudeTargets?.locked && this.setTargets.from === 'claude' ? undefined : now?.updatedAt;
    return now && 'trainingDay' in s && worthChanging({ ...now, updatedAt: since }, s, this.today, this.goals.phaseSince) ? s : null;
  });
  foodUnit = $derived(this.settings?.foodUnit ?? 'g');
  /** What the app calls the AI coach. */
  assistant = $derived(this.settings?.assistantName?.trim() || 'Claude');
  today = $derived(localDate(new Date(this.now)));
  /** Garmin's daily numbers, oldest first. */
  garmin = $derived(
    Object.keys(this.files).filter((p) => p.startsWith('external/garmin/')).map((p) => this.json<GarminDay>(p))
      .filter((d): d is GarminDay => !!d?.date).sort((a, b) => a.date.localeCompare(b.date)),
  );
  garminStatus = $derived(this.json<{ garmin?: { lastOkDate?: string; error?: string } }>('sync-state.json')?.garmin);
  checkins = $derived(this.entries('checkin') as Checkin[]);
  /** "Still sore" and "Feels fresh" reports from the body map. */
  soreness = $derived(this.checkins.filter((c): c is Checkin & SorenessReport => c.when === 'soreness' && !!c.muscle && !!c.soreness));
  /** How fast each muscle recovers for this user, learned from those reports. */
  recoveryTimes = $derived(learnRecovery(this.workouts, this.library, this.soreness, this.now));
  /** Today's numbers from Garmin, plus any the user typed in. */
  garminToday = $derived(withManual(this.garmin.find((d) => d.date === this.today), this.checkins.find((c) => c.date === this.today && c.when === 'morning')?.manual, this.today));
  recovery = $derived(recovery(this.garmin, this.garminToday));
  cardio = $derived(cardio(this.garmin, this.today));
  streaks = $derived.by(() => {
    const sleep = new Map(this.garmin.flatMap((d): [string, Night][] => (d.sleep?.minutes || d.sleep?.score ? [[d.date, { minutes: d.sleep.minutes, score: d.sleep.score }]] : [])));
    for (const c of this.checkins) if (c.manual?.sleepHours && !sleep.has(c.date)) sleep.set(c.date, { minutes: c.manual.sleepHours * 60 });
    return streaks({
      training: new Set([...this.workouts.map((w) => w.date), ...this.garmin.filter((d) => d.activities?.some(isRun)).map((d) => d.date)]),
      perWeek: Math.max(1, this.json<{ training?: { daysPerWeek?: { min?: number } } }>('profile/facts.json')?.training?.daysPerWeek?.min ?? 3),
      meals: this.meals,
      proteinTarget: (this.targets?.trainingDay ?? this.targets?.restDay)?.proteinG ?? null,
      sleep,
    }, this.today);
  });
  schedule = $derived.by((): Schedule => {
    const s = this.json<Schedule>('plans/schedule.json');
    return { ...s, blocks: s?.blocks ?? [], trips: s?.trips ?? [] };
  });
  calendar = $derived.by((): Calendar => {
    const c = this.json<Calendar>('external/calendar/next-14-days.json');
    return { ...c, events: c?.events ?? [] };
  });
  calendarStatus = $derived(this.json<{ calendar?: { lastOkAt?: string; error?: string } }>('sync-state.json')?.calendar);
  /** Changes to the HudFit calendar that are waiting for the user's OK. */
  calendarChanges = $derived(calendarChanges(this.schedule, this.today, localIso(new Date(this.now)).slice(11, 16)));
  calendarWaiting = $derived(this.calendarChanges.add.length + this.calendarChanges.move.length + this.calendarChanges.remove.length);
  kitOutdated = $derived(!this.preview && this.connected && '.hudfit/kit.json' in this.files && this.json<{ version: string }>('.hudfit/kit.json')?.version !== kitVersion);

  private db!: Db;
  private again = false;

  async start(): Promise<void> {
    try {
      // A preview left open when the app was closed is thrown away.
      await deleteDb(PREVIEW_DB).catch(() => {});
      await this.open(await openDb());
    } catch {
      this.storageError = true;
    }
    this.ready = true;
    if (this.storageError) return;
    navigator.storage?.persist?.().catch(() => {});
    addEventListener('online', () => this.sync());
    addEventListener('offline', () => (this.offline = true));
    document.addEventListener('visibilitychange', () => {
      this.now = Date.now();
      if (document.visibilityState === 'visible') this.sync();
    });
    setInterval(() => (this.now = Date.now()), 60_000);
    this.sync();
  }

  private async open(db: Db): Promise<void> {
    this.db = db;
    this.conn = ((await db.get('kv', 'connection')) as Connection | undefined) ?? null;
    this.lastSync = ((await db.get('kv', 'lastSync')) as string | undefined) ?? null;
    this.draft = ((await db.get('kv', 'workoutDraft')) as Draft | undefined) ?? null;
    this.problem = null;
    this.photos.clear();
    await this.reload();
  }

  private async reload(): Promise<void> {
    this.files = Object.fromEntries((await this.db.getAll('files')).map((f) => [f.path, f.text]));
    this.logs = await this.db.getAll('logs');
    // Photos upload with the entry they belong to, so they aren't counted. A preview never uploads.
    this.pending = this.preview ? 0 : (await this.db.getAllKeys('outbox')).filter((path) => !path.startsWith('logs/media/')).length;
  }

  /** Opens the app with made-up data, in storage of its own that's deleted afterwards. */
  async startPreview(): Promise<void> {
    if (this.preview || this.busy) return;
    const real = this.db;
    await deleteDb(PREVIEW_DB);
    const db = await openDb(PREVIEW_DB);
    const now = new Date();
    const files = sampleData(now, phoneTimeZone(), kitVersion);
    const tx = db.transaction(['files', 'kv'], 'readwrite');
    await Promise.all([
      ...Object.entries(files).map(([path, text]) => tx.objectStore('files').put({ path, sha: 'preview', text })),
      tx.objectStore('kv').put(now.toISOString(), 'lastSync'),
      tx.done,
    ]);
    real.close();
    this.preview = true;
    await this.open(db);
  }

  /** Leaves the preview and deletes everything in it. */
  async endPreview(): Promise<void> {
    if (!this.preview) return;
    this.db.close();
    this.preview = false;
    this.tokenNeeded = false;
    await deleteDb(PREVIEW_DB).catch(() => {});
    await this.open(await openDb());
  }

  /** Stops anything that needs GitHub during a preview, and explains why. */
  private needsToken(): void {
    if (!this.preview) return;
    this.tokenNeeded = true;
    throw new Error(TOKEN_NEEDED);
  }

  /** Reads a JSON file from the data repo. Null if it's missing or broken. */
  json<T>(path: string): T | null {
    try {
      return JSON.parse(this.files[path]) as T;
    } catch {
      return null;
    }
  }

  /** Entries of one kind, from this phone and from the repo, newest first. */
  entries(type: LogType): LogEntry[] {
    return current(this.everyEntry(type)).sort((a, b) => (a.id < b.id ? 1 : -1));
  }

  /** Same, but unsorted and including entries that were corrected or deleted. */
  private everyEntry(type: LogType): LogEntry[] {
    const all = new Map<string, LogEntry>();
    for (const path of Object.keys(this.files)) {
      if (!path.startsWith(logFolder(type))) continue;
      const entry = this.json<LogEntry>(path);
      if (entry?.id) all.set(entry.id, entry);
    }
    for (const e of this.logs) if (e.type === type) all.set(e.id, e);
    return [...all.values()];
  }

  /** Whether a planned session has been done. Runs count once Garmin has one for that day. */
  done(s: PlanSession): boolean {
    return isDone(s, this.workouts) || (s.kind === 'run' && this.garmin.some((d) => d.date === s.date && d.activities?.some(isRun)));
  }

  /** Saves an entry on the phone. It uploads by itself when there's a connection. */
  async log(type: LogType, fields: Record<string, unknown>, photos: Photo[] = []): Promise<void> {
    const now = new Date();
    await saveLog(this.db, type, { schemaVersion: 1, id: ulid(), type, loggedAt: localIso(now), date: localDate(now), ...fields }, photos);
    await this.reload();
    void this.sync();
  }

  /** Garmin activity files with HudFit's sets in them, made by Claude's Garmin script. */
  garminFiles = $derived(this.json<GarminFiles>('external/garmin-files.json')?.files ?? []);
  /** Claude's names for workouts whose planned title no longer fits. */
  workoutTitles = $derived(this.json<{ titles?: WorkoutTitle[] }>('coach/workout-titles.json')?.titles ?? []);
  /** A workout's ID and its earlier versions' IDs, for things saved against an earlier version. */
  workoutIds(w: Workout): string[] {
    return lineage(this.entries('workout'), w.id);
  }
  /** What to call a logged workout, and who named it. */
  titleOf(w: Workout) {
    return workoutTitle(w, this.workoutIds(w), Array.isArray(this.workoutTitles) ? this.workoutTitles : [], this.workoutPlan.sessions);
  }
  /** Downloads one of them. Throws if it can't. */
  async garminFile(path: string): Promise<Uint8Array> {
    if (this.preview) throw new Error(TOKEN_NEEDED);
    if (!this.conn?.token) throw new Error('Connect to your data repo first.');
    const bytes = await fetchFile(this.db, path, this.client());
    if (!bytes) throw new Error("The file isn't in your data repo yet. Try again after the app has synced.");
    return bytes;
  }

  private photos = new Map<string, Promise<string | null>>();
  /** A photo from the data repo, ready to show. Null if it isn't on the phone and can't be downloaded now. */
  photoUrl(path: string): Promise<string | null> {
    let found = this.photos.get(path);
    if (!found) {
      const gh = this.conn?.token && !this.preview ? this.client() : null;
      found = loadPhoto(this.db, path, gh).then((b64) => (b64 ? URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'image/jpeg' })) : null)).catch(() => null);
      this.photos.set(path, found);
      // Try again next time if it couldn't be found.
      found.then((url) => url || this.photos.delete(path));
    }
    return found;
  }

  /** Keeps the workout in progress on the phone. Pass null once it's finished or discarded. */
  async saveDraft(draft: Draft | null, show = true): Promise<void> {
    if (draft) await this.db.put('kv', draft, 'workoutDraft');
    else await this.db.delete('kv', 'workoutDraft');
    if (show) this.draft = draft;
  }

  /** Changes goals.json, starting from its latest contents. */
  async updateGoals(change: (g: GoalsFile) => GoalsFile): Promise<void> {
    await saveFile(this.db, 'goals.json', JSON.stringify(change(this.goals), null, 2) + '\n');
    await this.reload();
    void this.sync();
  }

  /** Changes settings.json, starting from its latest contents. */
  async updateSettings(change: Partial<Settings>): Promise<void> {
    const now: Settings = this.json<Settings>('settings.json') ?? { schemaVersion: 1, timezone: phoneTimeZone(), weightUnit: 'lb', foodUnit: 'g' };
    await saveFile(this.db, 'settings.json', JSON.stringify({ ...now, ...change }, null, 2) + '\n');
    await this.reload();
    void this.sync();
  }

  /** All the user's data, as a ZIP file. */
  async exportZip(): Promise<{ bytes: Uint8Array<ArrayBuffer>; count: number; complete: boolean }> {
    this.needsToken();
    const { files, complete } = await collectData(this.db, this.client());
    return { bytes: zip(files), count: files.size, complete };
  }

  private client(): GitHub {
    const { owner, repo, token } = this.conn!;
    return new GitHub({ owner, repo, token: token! });
  }

  /** For the sync button. In a preview it explains that uploading needs a token. */
  syncNow(): void {
    if (this.preview) this.tokenNeeded = true;
    else void this.sync();
  }

  /** Uploads what's waiting, then downloads what's new. */
  async sync(): Promise<void> {
    if (!this.connected || this.preview) return;
    if (this.busy) {
      this.again = true;
      return;
    }
    this.busy = true;
    try {
      do {
        this.again = false;
        const gh = this.client();
        const commit = await push(this.db, gh);
        await pull(this.db, gh, commit);
      } while (this.again);
      this.lastSync = new Date().toISOString();
      await this.db.put('kv', this.lastSync, 'lastSync');
      this.problem = null;
      this.offline = false;
    } catch (e) {
      this.offline = e instanceof GitHubError && e.kind === 'offline';
      this.problem = this.offline ? null : explain(e);
    } finally {
      await this.reload().catch(() => {});
      this.busy = false;
    }
  }

  async connect(conn: Connection & { token: string }, done: (s: SetupStep) => void): Promise<void> {
    await this.endPreview();
    if (this.busy) throw new Error('Still busy with the last upload. Please try again in a moment.');
    this.busy = true;
    try {
      const [kit, template] = await Promise.all([import('virtual:kit'), import('virtual:data-template')]);
      const changedRepo = this.conn && (this.conn.owner !== conn.owner || this.conn.repo !== conn.repo);
      const gh = new GitHub(conn);
      if (changedRepo) {
        // Never show one repo's data while connected to another.
        await gh.info();
        await Promise.all([this.db.clear('files'), this.db.clear('logs'), this.db.clear('media'), this.db.delete('kv', 'pulledCommit')]);
      }
      const settings = JSON.parse(template.default['settings.json']);
      settings.timezone = phoneTimeZone();
      const starter = { ...template.default, 'settings.json': JSON.stringify(settings, null, 2) + '\n' };
      await setUpRepo(this.db, gh, kit.default, starter, done);
      await this.db.put('kv', conn, 'connection');
      this.conn = conn;
      this.problem = null;
      await this.reload();
    } finally {
      this.busy = false;
    }
    void this.sync();
  }

  /** Puts the latest instructions for Claude into the data repo. */
  async updateKit(): Promise<void> {
    this.needsToken();
    await this.connect({ ...this.conn!, token: this.conn!.token! }, () => {});
  }

  async forgetToken(): Promise<void> {
    this.needsToken();
    const conn = { ...this.conn!, token: null, tokenExpires: null };
    await this.db.put('kv', conn, 'connection');
    this.conn = conn;
    this.problem = null;
  }
}

export const TOKEN_NEEDED = 'This is a preview. Uploading to GitHub and syncing need your own data repo and token.';

export const phoneTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Turns an error into something a person can act on. */
export function explain(e: unknown): string {
  if (!(e instanceof GitHubError)) return e instanceof Error ? e.message : 'Something went wrong. Please try again.';
  switch (e.kind) {
    case 'offline': return "Can't reach GitHub. Check your connection and try again.";
    case 'token': return "GitHub didn't accept the token. It may have expired or been copied incompletely.";
    case 'permission': return 'The token can see your repo but can\'t save to it. Give it "Contents: Read and write" permission.';
    case 'not-found': return "GitHub can't find that repo. Check the name, and that your token was given access to it.";
    case 'rate-limit': return 'GitHub is asking the app to slow down. It will try again later.';
    case 'conflict': return 'GitHub was busy saving something else. Please try again.';
    default: return `GitHub reported a problem: ${e.message}`;
  }
}

export const app = new AppState();

/** Opens the Claude app with a command ready to send. */
export function claudeLink(command: string): string {
  return `https://claude.ai/code/new?repo=${encodeURIComponent(app.repoName)}&q=${encodeURIComponent(command)}`;
}

export const isInstalled = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
export const isIPhone = /iPhone|iPod/.test(navigator.userAgent);
