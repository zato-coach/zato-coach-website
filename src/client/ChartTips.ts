/**
 * The marks of a chart say their numbers when the pointer is on them. A touch
 * has no pointer that rests: there a tap on a mark opens it, and a tap on
 * another place closes it. Escape closes the tip that shows. A tip opens
 * above its mark, or below it where the window has no room above.
 */
export class ChartTips {
  private static readonly hit = '[data-hit]';
  private static readonly tip = '.tip';
  private static readonly header = '[data-header]';
  private static readonly open = 'data-open';
  /** A mark whose tip opens below it. */
  private static readonly below = 'data-tip-below';
  /** A mark that Escape closed. It stays closed until the pointer leaves it. */
  private static readonly shut = 'data-shut';

  private readonly root: Document;

  constructor(root: Document) {
    this.root = root;
  }

  start(): void {
    this.root.addEventListener('pointerover', (event) => this.place(ChartTips.markOf(event.target)));
    this.root.addEventListener('pointerdown', (event) => this.tap(event));
    this.root.addEventListener('pointerout', (event) => this.leave(event));
    this.root.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') this.dismiss();
    });
  }

  private tap(event: PointerEvent): void {
    if (event.pointerType === 'mouse') return;
    const target = ChartTips.markOf(event.target);
    for (const mark of this.marks(`[${ChartTips.open}]`)) {
      if (mark !== target) mark.removeAttribute(ChartTips.open);
    }
    this.place(target);
    target?.toggleAttribute(ChartTips.open);
  }

  /** The tip of a mark opens below it when the room between the header and the mark is smaller than the tip. */
  private place(mark: Element | null): void {
    const tip = mark?.querySelector<HTMLElement>(ChartTips.tip);
    if (!mark || !tip) return;
    const header = this.root.querySelector(ChartTips.header)?.getBoundingClientRect().bottom ?? 0;
    mark.toggleAttribute(ChartTips.below, mark.getBoundingClientRect().top - header < tip.offsetHeight);
  }

  private dismiss(): void {
    for (const mark of this.marks(`[${ChartTips.open}]`)) mark.removeAttribute(ChartTips.open);
    for (const mark of this.marks(':hover')) mark.setAttribute(ChartTips.shut, '');
  }

  private leave(event: PointerEvent): void {
    const mark = ChartTips.markOf(event.target);
    const next = event.relatedTarget;
    if (mark && !(next instanceof Node && mark.contains(next))) mark.removeAttribute(ChartTips.shut);
  }

  private marks(state: string): NodeListOf<Element> {
    return this.root.querySelectorAll(`${ChartTips.hit}${state}`);
  }

  private static markOf(target: EventTarget | null): Element | null {
    return target instanceof Element ? target.closest(ChartTips.hit) : null;
  }
}
