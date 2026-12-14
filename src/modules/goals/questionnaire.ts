export interface Field { id: string; label: string; kind: 'line' | 'text' | 'date' | 'weight' | 'select'; hint?: string; options?: string[] }
export interface Section { topic: string; note?: string; fields: Field[] }

export const questionnaire: Section[] = [
  {
    topic: 'Body',
    note: 'For estimating your calories.',
    fields: [
      { id: 'birthDate', label: 'Date of birth', kind: 'date' },
      { id: 'sex', label: 'Sex', kind: 'select', options: ['Male', 'Female'] },
      { id: 'height', label: 'Height', kind: 'line', hint: '5 ft 8 in' },
      { id: 'weight', label: 'Current weight (lb)', kind: 'weight', hint: '150' },
      { id: 'goalWeight', label: 'Goal weight (lb), if you have one', kind: 'weight' },
    ],
  },
  {
    topic: 'Schedule',
    fields: [
      { id: 'commitments', label: 'Work, school and other commitments', kind: 'text', hint: 'Work 8–5 on weekdays, class Tuesday nights' },
      { id: 'workoutTimes', label: 'Best days and times to work out', kind: 'text', hint: 'Mornings before work, not Fridays' },
      { id: 'sleepTimes', label: 'When you usually wake up and go to bed', kind: 'line' },
    ],
  },
  {
    topic: 'Training',
    fields: [
      { id: 'experience', label: 'Your experience and what you do now', kind: 'text', hint: 'Lifting on and off for 2 years, mostly machines' },
      { id: 'gym', label: 'Where you train, and the equipment there', kind: 'text' },
      { id: 'amount', label: 'Workouts per week, and how long each one lasts', kind: 'line', hint: '3–4 a week, 45 minutes' },
      { id: 'exercises', label: 'Exercises you love or hate', kind: 'text' },
    ],
  },
  {
    topic: 'Food',
    fields: [
      { id: 'excluded', label: "Allergies, and foods you won't eat", kind: 'text' },
      { id: 'likes', label: 'Foods you like and eat often', kind: 'text' },
      { id: 'eating', label: 'What a normal day of eating looks like', kind: 'text' },
    ],
  },
  {
    topic: 'Health',
    note: 'Your coach plans around these, and checks supplements against them. It never gives advice about prescriptions.',
    fields: [
      { id: 'medications', label: 'Medications and supplements', kind: 'text', hint: 'Names and doses' },
      { id: 'conditions', label: 'Health conditions', kind: 'text' },
      { id: 'injuries', label: 'Injuries or pain', kind: 'text' },
    ],
  },
  { topic: 'Anything else', fields: [{ id: 'other', label: 'What else should your coach know?', kind: 'text' }] },
];

/** Turns the answers into one update per section, skipping anything blank. */
export function toUpdates(answers: Record<string, string | undefined>): { topic: string; text: string; ids: string[] }[] {
  return questionnaire.flatMap(({ topic, fields }) => {
    const filled = fields.filter((f) => answers[f.id]?.trim());
    if (!filled.length) return [];
    return [{ topic, text: filled.map((f) => `${f.label}: ${answers[f.id]!.trim()}`).join('\n'), ids: filled.map((f) => f.id) }];
  });
}
