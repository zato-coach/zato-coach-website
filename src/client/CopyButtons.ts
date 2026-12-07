/**
 * The buttons that copy a line to the clipboard. Each button stands next to
 * its line. The page hides the buttons. This script shows them where the
 * browser gives the page a clipboard: it does so at a secure address only.
 */
export class CopyButtons {
  private static readonly doneMilliseconds = 1600;

  private readonly root: ParentNode;
  private readonly clipboard: Clipboard;

  private constructor(root: ParentNode, clipboard: Clipboard) {
    this.root = root;
    this.clipboard = clipboard;
  }

  /** The buttons of a page for the clipboard of its browser. There are none without a clipboard that takes text. */
  static for(root: ParentNode, clipboard: Clipboard | undefined): CopyButtons | undefined {
    return clipboard?.writeText ? new CopyButtons(root, clipboard) : undefined;
  }

  start(): void {
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
      button.hidden = false;
      button.addEventListener('click', () => void this.copy(button));
    }
  }

  private async copy(button: HTMLButtonElement): Promise<void> {
    const line = button.parentElement?.querySelector<HTMLElement>('[data-copy-text]');
    if (!line) return;
    try {
      await this.clipboard.writeText(line.textContent ?? '');
    } catch {
      return;
    }
    this.confirm(button);
  }

  /**
   * Says "copied" on the button for a moment, and to assistive technology.
   * The buttons of a group share one status: it says "copied" for as long as
   * a button of the group does.
   */
  private confirm(button: HTMLButtonElement): void {
    if (button.hasAttribute('data-copied')) return;
    const label = button.textContent ?? '';
    const done = button.dataset.done ?? label;
    const group = button.closest('[data-copy-group]');
    const status = group?.querySelector<HTMLElement>('[data-copy-status]');
    button.textContent = done;
    button.toggleAttribute('data-copied', true);
    if (status) status.textContent = done;
    setTimeout(() => {
      button.textContent = label;
      button.removeAttribute('data-copied');
      if (status && !group?.querySelector('[data-copied]')) status.textContent = '';
    }, CopyButtons.doneMilliseconds);
  }
}
