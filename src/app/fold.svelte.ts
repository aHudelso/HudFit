/** Which fold-down sections are open, kept between visits. Unset means the section's default. */
const KEY = 'hudfit-folds';

function load(): Record<string, boolean> {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}
const folds = $state<Record<string, boolean>>(load());

export const isOpen = (id: string, start: boolean): boolean => (typeof folds[id] === 'boolean' ? folds[id] : start);
export function setOpen(id: string, open: boolean): void {
  folds[id] = open;
  try {
    localStorage.setItem(KEY, JSON.stringify(folds));
  } catch {
    // Private browsing can refuse storage. It still works until the app closes.
  }
}
