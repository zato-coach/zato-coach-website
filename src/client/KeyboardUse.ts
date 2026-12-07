/**
 * Marks the page while the visitor moves the focus with the keyboard. The
 * ring of a radio button that is not drawn shows by this mark as well as by
 * `:focus-visible`, which a browser can leave off after an arrow key.
 */
export class KeyboardUse {
  private static readonly mark = 'data-keys';
  private static readonly keys = ['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

  private readonly root: HTMLElement;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  /** If the visitor moves the focus with the keyboard now. */
  static isOn(root: HTMLElement): boolean {
    return root.hasAttribute(KeyboardUse.mark);
  }

  start(): void {
    this.root.addEventListener('keydown', (event) => {
      if (KeyboardUse.keys.includes(event.key)) this.root.setAttribute(KeyboardUse.mark, '');
    });
    this.root.addEventListener('pointerdown', () => this.root.removeAttribute(KeyboardUse.mark));
  }
}
