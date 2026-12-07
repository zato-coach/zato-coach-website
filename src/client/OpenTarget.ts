/** Opens a `<details>` when a link on the page points at it. Without the script the link scrolls to the closed one. */
export class OpenTarget {
  start(): void {
    document.addEventListener('click', (event) => {
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
      if (link) OpenTarget.open(link.hash);
    });
    window.addEventListener('hashchange', () => OpenTarget.open(window.location.hash));
    OpenTarget.open(window.location.hash);
  }

  /** The id that a hash names. A hash that is not an encoded id names none. */
  static idOf(hash: string): string {
    try {
      return decodeURIComponent(hash.slice(1));
    } catch {
      return '';
    }
  }

  private static open(hash: string): void {
    const id = OpenTarget.idOf(hash);
    const target = id ? document.getElementById(id) : null;
    if (target instanceof HTMLDetailsElement) target.open = true;
  }
}
