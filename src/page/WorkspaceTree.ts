import type { DemoFile } from '../build/DemoSnapshot.ts';
import { TreeArcs, type Arc } from '../lib/TreeArcs.ts';

/**
 * A row of the tree: a folder, a Markdown file, or a file that is not a
 * Markdown file. That one has a label and no more: it does not open.
 */
export interface TreeRow {
  label: string;
  /** How many folder rows the row is under. */
  depth: number;
  /** The row of the folder that the row is in. A top folder has none. */
  parent?: TreeRow;
  /** A folder row: its path, with the slash at the end. */
  path?: string;
  /** A folder row: the number of Markdown files in the folder, at any depth. A folder without one does not open. */
  holds?: number;
  /** A folder row: true when its rows show. */
  open?: boolean;
  /** A file row: the file. */
  file?: DemoFile;
}

interface Folder {
  name: string;
  path: string;
  folders: Folder[];
  files: DemoFile[];
}

/**
 * The Markdown files of a workspace as the rows of a folder tree, in the
 * order of an editor: the folders of a folder first, then its files. Each
 * folder and each file has a row, with two exceptions. A folder that holds
 * nothing but one folder is one row with it, like `pins/` > `directives/2026/`.
 * A folder that holds nothing but the document of its own name, like the
 * folder of a session, is the row of that document. Below the row of a
 * record is one row for each original that the record keeps.
 */
export class WorkspaceTree {
  /** Pixels. The arcs are drawn with it, and the styles get it as `--row`. */
  static readonly rowHeight = 24;
  /** The folders of the demo workspace that are open at first. */
  static readonly openAtFirst = ['coaching-sessions/2026/', 'dossiers/active/', 'pins/open-questions/2026/'];

  readonly rows: TreeRow[];
  private readonly arcs = new TreeArcs(WorkspaceTree.rowHeight);

  /** `folders` are the top folders in the order of the tree. The folders `open` and the folders they are in are open at first, the others are closed. */
  constructor(files: DemoFile[], folders: string[], open = WorkspaceTree.openAtFirst) {
    this.rows = folders.flatMap((name) => WorkspaceTree.rowsOf(WorkspaceTree.folder(name, `${name}/`, files)));
    for (const path of open) this.open(path);
    this.requireOneAddressPerFile();
  }

  /** The rows that show: those whose folders are all open. */
  get shown(): TreeRow[] {
    return this.rows.filter((row) => TreeArcs.shownRowOf(row) === row);
  }

  /** The files in the folder of a document that has the name of its folder, like the documents of a dossier. */
  partsOf(file: DemoFile): DemoFile[] {
    const folders = file.path.split('/').slice(0, -1);
    if (folders.at(-1) !== file.id) return [];
    return this.files.filter((other) => other !== file && other.path.startsWith(`${folders.join('/')}/`));
  }

  /** The name of the row of a file on the page. A link to the file points at it. */
  static addressOf(file: string): string {
    return `open-${file.replace(/\s+/g, '-')}`;
  }

  /** The address of a file that the tree has a row for. */
  addressTo(file: string): string | undefined {
    return this.rowOf(file) ? WorkspaceTree.addressOf(file) : undefined;
  }

  /** The content of the picture of the arcs of a file, as the tree is at first. */
  arcsOf(file: DemoFile): string {
    return this.arcs.markup(this.arcsFrom(file));
  }

  /** The arcs of a file. A link to a file without a row is an error. */
  arcsFrom(file: DemoFile): Arc[] {
    const shown = this.shown;
    const rowOf = (id: string) => shown.indexOf(TreeArcs.shownRowOf(this.found(id)));
    return TreeArcs.from(file.id, (id) => this.found(id).file!.links, rowOf);
  }

  private get files(): DemoFile[] {
    return this.rows.flatMap((row) => (row.file ? [row.file] : []));
  }

  private rowOf(file: string): TreeRow | undefined {
    return this.rows.find((row) => row.file?.id === file);
  }

  private found(file: string): TreeRow {
    const row = this.rowOf(file);
    if (!row) throw new Error(`The tree of the workspace has no file "${file}".`);
    return row;
  }

  private open(path: string): void {
    const row = this.rows.find((candidate) => candidate.path === path);
    if (!row) throw new Error(`The tree of the workspace has no folder "${path}" to open.`);
    for (let folder: TreeRow | undefined = row; folder; folder = folder.parent) folder.open = true;
  }

  private requireOneAddressPerFile(): void {
    const addresses = this.files.map((file) => WorkspaceTree.addressOf(file.id));
    const twice = addresses.find((address, index) => addresses.indexOf(address) !== index);
    if (twice) throw new Error(`Two files of the workspace have the address "${twice}" on the page.`);
  }

  /** A folder of the workspace with the Markdown files under `path`, and its folders in the same way. */
  private static folder(name: string, path: string, files: DemoFile[]): Folder {
    const inside = files.filter((file) => file.path.startsWith(path));
    const below = (file: DemoFile) => file.path.slice(path.length).split('/');
    const names = [...new Set(inside.filter((file) => below(file).length > 1).map((file) => below(file)[0]))].sort();
    return {
      name,
      path,
      folders: names.map((child) => WorkspaceTree.folder(child, `${path}${child}/`, inside)),
      files: inside.filter((file) => below(file).length === 1),
    };
  }

  /** The row of a folder, then the rows of what it holds. */
  private static rowsOf(top: Folder, parent?: TreeRow): TreeRow[] {
    const { folder, label } = WorkspaceTree.merged(top);
    const row: TreeRow = { label, depth: parent ? parent.depth + 1 : 0, parent, path: folder.path, holds: WorkspaceTree.count(folder), open: false };
    const folders = folder.folders.flatMap((child) =>
      WorkspaceTree.isDocument(child) ? [WorkspaceTree.fileRow(child.files[0], `${child.name}/`, row)] : WorkspaceTree.rowsOf(child, row),
    );
    const files = folder.files.flatMap((file) => [
      WorkspaceTree.fileRow(file, file.path.slice(folder.path.length), row),
      ...(file.originals ?? []).map((label): TreeRow => ({ label, depth: row.depth + 1, parent: row })),
    ]);
    return [row, ...folders, ...files];
  }

  /** A folder with the folders below it that it shares a row with. */
  private static merged(top: Folder): { folder: Folder; label: string } {
    let folder = top;
    let label = `${folder.name}/`;
    while (folder.files.length === 0 && folder.folders.length === 1 && !WorkspaceTree.isDocument(folder.folders[0])) {
      folder = folder.folders[0];
      label += `${folder.name}/`;
    }
    return { folder, label };
  }

  private static fileRow(file: DemoFile, label: string, parent: TreeRow): TreeRow {
    return { label, depth: parent.depth + 1, parent, file };
  }

  /** True for a folder that holds nothing but the document of its own name. */
  private static isDocument(folder: Folder): boolean {
    return folder.folders.length === 0 && folder.files.length === 1 && folder.files[0].id === folder.name;
  }

  private static count(folder: Folder): number {
    return folder.files.length + folder.folders.reduce((sum, child) => sum + WorkspaceTree.count(child), 0);
  }
}
