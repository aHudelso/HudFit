import { registerSW } from 'virtual:pwa-register';

/** Tells the user when a new version of the app has downloaded. */
class Update {
  ready = $state(false);
  apply: () => void = () => {};

  start(): void {
    const update = registerSW({
      onNeedRefresh: () => (this.ready = true),
      onRegisteredSW: (_url, reg) => {
        // iPhones keep the app open for days, so look for updates whenever it's reopened.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') reg?.update().catch(() => {});
        });
      },
    });
    this.apply = () => void update(true);
  }
}
export const update = new Update();
