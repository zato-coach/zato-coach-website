import type { Comet } from '../lib/Comet.ts';
import type { CometPath } from './CometPath.ts';

/**
 * The mark of the first screen runs its lap once, then rests as the logo.
 * At rest it can take a breath: the tail draws in a little and comes back.
 */
export class OpeningLap {
  /** How far the tail draws in during a breath, as a lap fraction. */
  private static readonly breathDepth = 0.02;

  private readonly section: HTMLElement | null;
  private readonly labels: HTMLElement[];
  private readonly comet: Comet;
  private readonly path: CometPath | null;
  private resting = false;
  private breathing = false;
  private tail = 0;

  constructor(root: ParentNode, comet: Comet, path: CometPath | null) {
    this.section = root.querySelector<HTMLElement>('#top');
    this.labels = Array.from(this.section?.querySelectorAll<HTMLElement>('.lap__label') ?? []);
    this.comet = comet;
    this.path = path;
  }

  /** Where the tail of the resting mark is now, as a lap fraction. 0 is the logo. */
  get restingTail(): number {
    return this.tail;
  }

  run(milliseconds: number, calm: boolean): void {
    if (!this.section || !this.path) return;
    if (calm) {
      this.section.setAttribute('data-run', '');
      return;
    }
    this.section.querySelector('[data-lap]')?.setAttribute('data-live', '');
    const started = performance.now();
    const frame = (now: number) => {
      const elapsed = Math.min(Math.max((now - started) / milliseconds, 0), 1);
      this.draw(OpeningLap.ease(elapsed) * this.comet.track.markEnd);
      this.section!.setAttribute('data-run', '');
      if (elapsed < 1) requestAnimationFrame(frame);
      else this.resting = true;
    };
    requestAnimationFrame(frame);
  }

  /** One breath of the resting mark. The head stays where it is. */
  breathe(milliseconds: number): void {
    if (!this.resting || this.breathing) return;
    this.breathing = true;
    const started = performance.now();
    const frame = (now: number) => {
      const elapsed = Math.min(Math.max((now - started) / milliseconds, 0), 1);
      this.breathing = elapsed < 1;
      this.tail = this.breathing ? OpeningLap.breathDepth * Math.sin(Math.PI * elapsed) ** 2 : 0;
      this.path!.draw(this.comet.outline(this.comet.track.markEnd, this.tail));
      if (this.breathing) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  private draw(head: number): void {
    this.path!.draw(this.comet.outline(head));
    const stations = this.labels.length;
    this.labels.forEach((label, index) => label.toggleAttribute('data-on', head >= index / stations - 0.005));
  }

  private static ease(t: number): number {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
}
