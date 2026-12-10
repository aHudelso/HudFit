/** The one reply or edit being written in the inbox. Kept if the app closes. */
export interface Box { kind: 'edit' | 'reply'; id: string; text: string }
const KEY = 'hudfit-inbox-box';

function saved(): Box | null {
  try {
    const b = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return typeof b?.text === 'string' ? b : null;
  } catch {
    return null;
  }
}
let box = $state.raw<Box | null>(saved());

export const openBox = () => box;
export function setBox(next: Box | null) {
  box = next;
  if (next) localStorage.setItem(KEY, JSON.stringify(next));
  else localStorage.removeItem(KEY);
}
