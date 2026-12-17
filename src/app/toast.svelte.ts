/** A short message at the bottom of the screen, such as "Sent to Coach inbox". It fades after a few seconds. */
export const toast = $state<{ text: string; link?: { href: string; label: string }; n: number }>({ text: '', n: 0 });
let timer: ReturnType<typeof setTimeout> | undefined;

export function showToast(text: string, link?: { href: string; label: string }) {
  toast.text = text;
  toast.link = link;
  toast.n++;
  clearTimeout(timer);
  timer = setTimeout(() => (toast.text = ''), 4000);
}
