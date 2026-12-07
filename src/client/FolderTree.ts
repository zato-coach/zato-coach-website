import { TreeArcs } from '../lib/TreeArcs.ts';
import { KeyboardUse } from './KeyboardUse.ts';
import { OpenTarget } from './OpenTarget.ts';
import { RestoredPlace } from './RestoredPlace.ts';

/** The parts of a file row: its radio button, its page, and the picture of its arcs. */
interface FileParts {
  pick: HTMLInputElement;
  sheet: HTMLElement;
  arcs: Element;
}

interface Row {
  /** The button of a folder, the label of a file, or a row that does not open. */
  element: HTMLElement;
  /** The row of the folder that the row is in. */
  parent?: Row;
  /** A folder row: true while its rows show. */
  open: boolean;
  /** A folder row: its button. */
  button?: HTMLButtonElement;
  file?: FileParts;
}

/**
 * The folder tree of the workspace. A press on a folder shows or hides its
 * rows. A file opens by its row, or by a link to it in the tree: the script
 * gives each of these links its address, and opens the file that the address
 * of the page names. The page of a file stays open when a folder hides its
 * row. A row without a button and without a radio button
 * does not open. After each change the rows that show get their lines in the
 * grid, and the arcs of the open file are drawn again: an arc ends at the row
 * that shows the file.
 */
export class FolderTree {
  private static readonly header = '[data-header]';

  private readonly root: HTMLElement;
  private readonly rows: Row[];
  private readonly files = new Map<string, Row>();
  private readonly arcs: TreeArcs;
  private opened: Row | undefined;

  constructor(root: HTMLElement) {
    this.root = root;
    this.rows = FolderTree.read(root);
    for (const row of this.rows) if (row.file) this.files.set(row.file.pick.id, row);
    this.arcs = new TreeArcs(Number.parseFloat(root.style.getPropertyValue('--row')));
    this.opened = this.rows.find((row) => row.file?.pick.checked);
  }

  static find(root: ParentNode): FolderTree | undefined {
    const tree = root.querySelector<HTMLElement>('[data-tree]');
    return tree ? new FolderTree(tree) : undefined;
  }

  start(): void {
    for (const row of this.rows) {
      if (row.file) this.turnOnFile(row, row.file);
      if (row.button) this.turnOn(row, row.button);
    }
    for (const link of this.root.querySelectorAll<HTMLAnchorElement>('a[data-opens]')) link.href = `#${link.dataset.opens}`;
    this.root.addEventListener('click', (event) => this.follow(event));
    window.addEventListener('hashchange', () => this.openAddressed());
    this.draw();
    this.openAddressed(!RestoredPlace.isPutBack());
  }

  /** The rows of the tree in the order of the page. Each row is in the last folder above it that is one step less deep. */
  private static read(root: HTMLElement): Row[] {
    const folders: Row[] = [];
    return Array.from(root.querySelectorAll<HTMLElement>('.tree__row'), (element) => {
      const depth = Number(element.style.getPropertyValue('--depth'));
      const row: Row = { element, parent: depth ? folders[depth - 1] : undefined, open: element.getAttribute('aria-expanded') === 'true' };
      if (element instanceof HTMLButtonElement) {
        row.button = element;
        folders[depth] = row;
      } else {
        row.file = FolderTree.fileOf(element);
      }
      return row;
    });
  }

  /** The label of a file row has a radio button. Its page and the picture of its arcs come after it. */
  private static fileOf(label: HTMLElement): FileParts | undefined {
    const pick = label instanceof HTMLLabelElement ? label.control : null;
    const sheet = label.nextElementSibling;
    const arcs = sheet?.nextElementSibling;
    return pick instanceof HTMLInputElement && sheet instanceof HTMLElement && arcs ? { pick, sheet, arcs } : undefined;
  }

  private turnOn(folder: Row, button: HTMLButtonElement): void {
    button.disabled = false;
    button.addEventListener('click', () => {
      this.setOpen(folder, !folder.open);
      this.draw();
    });
  }

  /** The arrow keys choose a file by its radio button. A tap or a click on the row chooses it by the row. */
  private turnOnFile(row: Row, file: FileParts): void {
    file.pick.addEventListener('change', () => this.pick(row));
    row.element.addEventListener('click', () => this.press(row, file.sheet));
  }

  private setOpen(folder: Row, open: boolean): void {
    folder.open = open;
    folder.element.setAttribute('aria-expanded', String(open));
  }

  private show(file: Row): void {
    this.opened = file;
    this.draw();
  }

  /** The radio button of a file is chosen. When a key chose it, its row comes into view: not every browser brings it there. */
  private pick(row: Row): void {
    this.show(row);
    if (KeyboardUse.isOn(this.root.ownerDocument.documentElement)) row.element.scrollIntoView({ block: 'nearest' });
  }

  /** A tap or a click on the row of a file. Where the page of the file is below the tree, the page comes into view. */
  private press(row: Row, sheet: HTMLElement): void {
    this.show(row);
    if (sheet.getBoundingClientRect().top >= row.element.getBoundingClientRect().bottom) sheet.scrollIntoView({ block: 'nearest' });
  }

  /** A link to a file of the tree opens the file in its place. The address of the page stays. */
  private follow(event: MouseEvent): void {
    const link = (event.target as Element | null)?.closest<HTMLElement>('a[data-opens]');
    const row = this.files.get(link?.dataset.opens ?? '');
    if (!row?.file) return;
    event.preventDefault();
    this.open(row, row.file);
    this.showStart(row.file.sheet);
  }

  /**
   * The page of a file takes the place of the page with the link. When its
   * start is above the header then, it comes into view at once: the visitor
   * reads a file from its start.
   */
  private showStart(sheet: HTMLElement): void {
    const header = this.root.ownerDocument.querySelector(FolderTree.header)?.getBoundingClientRect().bottom ?? 0;
    const page = sheet.firstElementChild ?? sheet;
    if (page.getBoundingClientRect().top < header) sheet.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  /**
   * The address of a link to a file, as the address of the page: the file
   * opens. Its row comes into view at once, without a scroll that runs while
   * the page of the file changes the height of the tree. A page that the
   * browser put back at its place stays there.
   */
  private openAddressed(toView = true): void {
    const row = this.files.get(OpenTarget.idOf(window.location.hash));
    if (!row?.file) return;
    this.open(row, row.file);
    if (toView) row.file.pick.scrollIntoView({ behavior: 'instant' });
  }

  /** Opens the folders that a file is in, and the file. The focus goes to its page. */
  private open(row: Row, file: FileParts): void {
    for (let folder = row.parent; folder; folder = folder.parent) this.setOpen(folder, true);
    this.show(row);
    file.sheet.tabIndex = -1;
    file.sheet.focus({ preventScroll: true });
  }

  private draw(): void {
    const shown = this.rows.filter((row) => TreeArcs.shownRowOf(row) === row);
    const holder = this.opened ? TreeArcs.shownRowOf(this.opened) : undefined;
    this.root.style.setProperty('--rows', String(shown.length));
    for (const row of this.rows) {
      FolderTree.place(row, shown.indexOf(row));
      row.element.toggleAttribute('data-holds-open', row === holder && row !== this.opened);
      if (!row.file) continue;
      row.file.pick.checked = row === this.opened && row === holder;
      row.file.sheet.toggleAttribute('data-open', row === this.opened);
    }
    if (this.opened?.file) this.opened.file.arcs.innerHTML = this.arcsOf(this.opened.file.pick.id, shown);
  }

  /** Puts a row on its line of the grid. A row that does not show is hidden, and its radio button is off: the keyboard skips it. */
  private static place(row: Row, index: number): void {
    const hidden = index < 0;
    row.element.hidden = hidden;
    row.element.style.gridRow = hidden ? '' : String(index + 1);
    row.element.style.setProperty('--i', String(Math.max(index, 0)));
    if (!row.file) return;
    row.file.pick.hidden = hidden;
    row.file.pick.disabled = hidden;
    row.file.pick.style.gridRow = hidden ? '' : `${index + 1} / ${index + 2}`;
  }

  private arcsOf(file: string, shown: Row[]): string {
    const linksOf = (id: string) => this.files.get(id)?.file?.pick.dataset.links?.match(/\S+/g) ?? [];
    const rowOf = (id: string) => shown.indexOf(TreeArcs.shownRowOf(this.files.get(id)!));
    return this.arcs.markup(TreeArcs.from(file, linksOf, rowOf));
  }
}
