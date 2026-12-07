import type { AutoMotion } from './AutoMotion.ts';
import type { Calm } from './Calm.ts';

/**
 * Swaps the last term of the headline in turn. It runs only while the headline
 * is on screen and motion that starts by itself may run. While the page is
 * calm the first term stays.
 */
export class HeadlineRotor {
  private readonly rotor: HTMLElement | null;
  private readonly terms: HTMLElement[];
  private readonly motion: AutoMotion;
  private readonly onSwap: () => void;
  private current = 0;
  private timer = 0;
  private onScreen = true;

  /** `onSwap` runs each time a term takes the place of another. */
  constructor(root: ParentNode, motion: AutoMotion, onSwap: () => void) {
    this.rotor = root.querySelector<HTMLElement>('[data-rotor]');
    this.terms = Array.from(this.rotor?.children ?? []) as HTMLElement[];
    this.motion = motion;
    this.onSwap = onSwap;
  }

  start(millisecondsPerTerm: number, calm: Calm): void {
    if (!this.rotor || this.terms.length < 2) return;
    const decide = () => {
      this.setLive(!calm.matches);
      this.setRunning(this.motion.allowed && this.onScreen, millisecondsPerTerm);
    };
    new IntersectionObserver(([entry]) => {
      this.onScreen = entry.isIntersecting;
      decide();
    }).observe(this.rotor);
    this.motion.onChange(decide);
    decide();
  }

  private setRunning(running: boolean, millisecondsPerTerm: number): void {
    window.clearInterval(this.timer);
    this.timer = 0;
    if (!running) return;
    this.timer = window.setInterval(() => {
      this.show((this.current + 1) % this.terms.length);
      this.onSwap();
    }, millisecondsPerTerm);
  }

  /** Live: the terms lie on each other, and one of them shows. Not live: the headline shows as built, with its first term. */
  private setLive(live: boolean): void {
    this.rotor!.toggleAttribute('data-live', live);
    if (live) return this.show(this.current);
    this.current = 0;
  }

  private show(index: number): void {
    this.terms.forEach((term, i) => {
      term.dataset.state = i === index ? 'shown' : i === this.current && index !== this.current ? 'gone' : '';
    });
    this.current = index;
  }
}
