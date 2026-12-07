/**
 * The scroll position of a page that the browser put back at its place: after
 * a reload, or on the way back from another page. The browser does that
 * before the script runs. Until the stages have decided, the styles hold the
 * height of a pinned stage for each travel distance, so the page is high
 * enough for the position. The parts of the script then change heights, and
 * the browser keeps the content in view, not the position.
 */
export class RestoredPlace {
  private readonly root: HTMLElement;
  /** The position that the browser has set. 0: it has set none. */
  private readonly top: number;

  constructor(root: HTMLElement) {
    this.root = root;
    this.top = RestoredPlace.isPutBack() ? window.scrollY : 0;
  }

  /** The stages have decided: the styles no longer hold their heights. */
  release(): void {
    this.root.classList.add('decided');
  }

  /** Sets the position again when the parts of the page have moved it. */
  keep(): void {
    if (this.top > 0 && window.scrollY !== this.top) window.scrollTo({ top: this.top, behavior: 'instant' });
  }

  /** True after a reload and on the way back from another page. */
  static isPutBack(): boolean {
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    return navigation?.type === 'reload' || navigation?.type === 'back_forward';
  }
}
