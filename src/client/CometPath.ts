/**
 * The comet of one figure on the page. Its owner draws it. Another part can
 * hold it for a time and draw it its own way. When that part lets go, the
 * comet is as its owner drew it last. An outline that the comet shows already
 * is no new drawing.
 */
export class CometPath {
  private readonly element: SVGPathElement;
  private own: string;
  private shown: string;
  private held = false;

  constructor(element: SVGPathElement) {
    this.element = element;
    this.own = this.shown = element.getAttribute('d') ?? '';
  }

  static find(root: ParentNode, selector: string): CometPath | null {
    const element = root.querySelector<SVGPathElement>(selector);
    return element ? new CometPath(element) : null;
  }

  draw(outline: string): void {
    this.own = outline;
    if (!this.held) this.show(outline);
  }

  hold(outline: string): void {
    this.held = true;
    this.show(outline);
  }

  release(): void {
    if (!this.held) return;
    this.held = false;
    this.show(this.own);
  }

  private show(outline: string): void {
    if (outline === this.shown) return;
    this.shown = outline;
    this.element.setAttribute('d', outline);
  }
}
