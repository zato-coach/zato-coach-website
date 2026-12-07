import type { DemoFile } from '../build/DemoSnapshot.ts';

export type Layer = 'always' | 'start' | 'need';

/**
 * The layer in which the coach loads each Markdown file of a workspace, by
 * the rules of the plugin. Always: the files of `context/`, in full. At
 * session start: the frontmatter of the documents that the digest lists.
 * When needed: every other file stays on disk until the coach opens it. Here
 * it opens one.
 *
 * The digest is the command `digest` of `scripts/coach_cli.py` in the plugin.
 * It lists documents: a pin, or the file of a folder that has the name of the
 * folder. Another file of that folder is a page of the document.
 */
export class ContextLayers {
  private static readonly alwaysFolder = 'context';
  private static readonly sessionFolder = 'coaching-sessions';
  private static readonly pinFolder = 'pins';
  /** The digest lists this many of the last sessions: `DEFAULT_RECENT_N` in `scripts/coach_cli.py` of the plugin. */
  private static readonly recentSessions = 10;
  /** The other folders whose documents the digest lists, each with the status that a document needs. */
  private static readonly digest: Record<string, string[]> = {
    dossiers: ['active', 'draft'],
    [ContextLayers.pinFolder]: ['active'],
    dashboards: ['active'],
    toolbox: ['active'],
  };

  private readonly files: DemoFile[];
  private readonly opened: string;
  private readonly recent: DemoFile[];

  /** `opened` is the id of the file that the coach opens when it needs it. */
  constructor(files: DemoFile[], opened: string) {
    this.files = files;
    this.opened = opened;
    this.recent = files
      .filter((file) => ContextLayers.folderOf(file) === ContextLayers.sessionFolder && ContextLayers.isDocument(file))
      .sort((a, b) => b.id.localeCompare(a.id))
      .slice(0, ContextLayers.recentSessions);
  }

  /** True for a file that is part of every session: a file directly in `context/`. */
  static isAlwaysLoaded(file: DemoFile): boolean {
    const parts = file.path.split('/');
    return parts[0] === ContextLayers.alwaysFolder && parts.length === 2;
  }

  /** The layer that lights a file in the figure. Undefined: the file stays on disk. */
  layerOf(file: DemoFile): Layer | undefined {
    if (ContextLayers.isAlwaysLoaded(file)) return 'always';
    if (file.id === this.opened) return 'need';
    return this.inDigest(file) ? 'start' : undefined;
  }

  count(layer: Layer): number {
    return this.files.filter((file) => this.layerOf(file) === layer).length;
  }

  /** The files that are not part of every session. The coach can open each of them. */
  get onDisk(): number {
    return this.files.filter((file) => !ContextLayers.isAlwaysLoaded(file)).length;
  }

  private inDigest(file: DemoFile): boolean {
    if (!ContextLayers.isDocument(file)) return false;
    return this.recent.includes(file) || (ContextLayers.digest[ContextLayers.folderOf(file)]?.includes(file.status ?? '') ?? false);
  }

  private static isDocument(file: DemoFile): boolean {
    const folders = file.path.split('/').slice(0, -1);
    return folders[0] === ContextLayers.pinFolder || folders.at(-1) === file.id;
  }

  private static folderOf(file: DemoFile): string {
    return file.path.split('/')[0];
  }
}
