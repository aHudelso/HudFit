import type { LibraryExercise } from '../../core/workout.ts';

/** Common exercises, so the list isn't empty on day one. Claude builds each user's own library from what they log. */
const NAMES = `Back squat, Front squat, Goblet squat, Hack squat, Leg press, Leg extension, Lying leg curl, Seated leg curl, Bulgarian split squat, Walking lunge, Step-up,
Deadlift, Romanian deadlift, Hip thrust, Glute bridge, Hip abduction machine, Hip adduction machine, Standing calf raise, Seated calf raise,
Barbell bench press, Dumbbell bench press, Incline barbell press, Incline dumbbell press, Chest press machine, Pec deck, Cable fly, Push-up, Dip,
Barbell row, Dumbbell row, Seated cable row, Machine row, Lat pulldown, Pull-up, Assisted pull-up, Face pull, Back extension,
Overhead press, Dumbbell shoulder press, Shoulder press machine, Lateral raise, Rear delt fly, Shrug,
Barbell curl, Dumbbell curl, Hammer curl, Preacher curl, Cable curl, Triceps pushdown, Overhead triceps extension, Skull crusher,
Plank, Crunch, Cable crunch, Hanging leg raise, Russian twist`;

export const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const builtIn: LibraryExercise[] = NAMES.split(/,\s*/).map((name) => ({ id: slug(name), name }));

/** The user's own library first, then common exercises it doesn't already cover. */
export function mergeLibrary(own: LibraryExercise[]): LibraryExercise[] {
  const ids = new Set(own.map((x) => x.id));
  return [...own, ...builtIn.filter((x) => !ids.has(x.id))];
}

export function search(library: LibraryExercise[], query: string, recent: string[], limit = 8): LibraryExercise[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const rank = (x: LibraryExercise) => (recent.indexOf(x.id) + 1 || 1000);
  return library
    .filter((x) => words.every((w) => [x.name, ...(x.aliases ?? [])].join(' ').toLowerCase().includes(w)))
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, limit);
}
