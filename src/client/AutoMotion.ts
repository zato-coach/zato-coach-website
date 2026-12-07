import type { Calm } from './Calm.ts';

/**
 * Says whether motion that starts by itself may run: the headline that changes
 * its last term, the mark that moves at rest, and the wheel of the scopes. The
 * visitor can pause it with each of its buttons. It also stops while the page
 * is calm and while the tab is hidden. The styles read the pause from the
 * attribute `data-motion-paused` of the document.
 */
export class AutoMotion {
  private readonly calm: Calm;
  private readonly buttons: HTMLButtonElement[];
  private readonly listeners: (() => void)[] = [];
  private paused = false;

  constructor(root: ParentNode, calm: Calm) {
    this.calm = calm;
    this.buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-motion-toggle]'));
  }

  /** The visitor has not paused the motion, and the page is not calm. The scopes are a wheel then, also while the tab is hidden. */
  get wanted(): boolean {
    return !this.paused && !this.calm.matches;
  }

  get allowed(): boolean {
    return this.wanted && !document.hidden;
  }

  start(): void {
    const changed = () => this.changed();
    this.calm.onChange(changed);
    document.addEventListener('visibilitychange', changed);
    for (const button of this.buttons) {
      button.addEventListener('click', () => {
        this.paused = !this.paused;
        changed();
      });
    }
    changed();
  }

  onChange(listener: () => void): void {
    this.listeners.push(listener);
  }

  private changed(): void {
    for (const button of this.buttons) {
      button.hidden = this.calm.matches;
      button.toggleAttribute('data-paused', this.paused);
    }
    document.documentElement.toggleAttribute('data-motion-paused', this.paused);
    for (const listener of this.listeners) listener();
  }
}
