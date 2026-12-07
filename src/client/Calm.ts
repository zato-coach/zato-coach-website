/**
 * Says whether the page stays at rest, as built: the visitor asked for
 * reduced motion, or the page is printed.
 */
export class Calm {
  private static readonly query = '(prefers-reduced-motion: reduce), print';

  private readonly media: MediaQueryList;
  private readonly listeners: (() => void)[] = [];
  private printing = false;

  constructor(view: Window) {
    this.media = view.matchMedia(Calm.query);
    this.media.addEventListener('change', () => this.changed());
    view.addEventListener('beforeprint', () => this.setPrinting(true));
    view.addEventListener('afterprint', () => this.setPrinting(false));
  }

  get matches(): boolean {
    return this.printing || this.media.matches;
  }

  onChange(listener: () => void): void {
    this.listeners.push(listener);
  }

  private setPrinting(printing: boolean): void {
    this.printing = printing;
    this.changed();
  }

  private changed(): void {
    for (const listener of this.listeners) listener();
  }
}
