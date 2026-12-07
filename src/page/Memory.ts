import { Copy } from '../build/Copy.ts';
import { DemoSnapshot, type DemoData, type DemoFile } from '../build/DemoSnapshot.ts';
import { html, raw, type Html } from '../build/Html.ts';
import { Wikilink } from '../build/Wikilink.ts';
import { TreeArcs } from '../lib/TreeArcs.ts';
import { ContextLayers } from './ContextLayers.ts';
import type { Lanes } from './Lanes.ts';
import { Parts } from './Parts.ts';
import { Properties } from './Properties.ts';
import { Section, type SectionCopy } from './Section.ts';
import { WorkspaceTree, type TreeRow } from './WorkspaceTree.ts';

type Reader = 'you' | 'coach' | 'always';

export interface MemoryCopy extends SectionCopy {
  headline: string;
  lead: string;
  tree: { label: string; note: string; hint: string; holds: { one: string; many: string }; inbox: { state: string; filed: string } };
  readers: Record<Reader, { label: string; note: string }>;
  plain: string;
  contents: string;
  original: { one: string; many: string };
}

/**
 * The section "The workspace": the folder tree of the demo workspace and one
 * file of it as a page. The visitor opens and closes the folders and chooses
 * the file. The page marks what each of its two readers reads, and arcs show
 * the links that the coach follows. The last row of the tree is the inbox. It
 * is empty: the coach has filed what Bob dropped into it as records, each
 * with its original next to it.
 */
export class Memory extends Section<MemoryCopy> {
  /** The top folders of the tree: the folders of the Markdown files, then the inbox. */
  static readonly folders = [...DemoSnapshot.folders, DemoSnapshot.inbox];
  /** The file that is open at first. */
  static readonly opened = DemoSnapshot.reviewPin;
  /** The record that the row of the inbox opens: a document that Bob dropped into the inbox. */
  static readonly filed = '261006-physio-assessment-achilles';
  private static readonly inbox = `${DemoSnapshot.inbox}/`;
  /** The shares of the way of the tree up the window between which each state draws. */
  private static readonly states = {
    folder: { name: 'folder', from: -0.34, to: -0.04 },
    page: { name: 'page', from: 0.08, to: 0.26 },
    links: { name: 'links', from: 0.42, to: 0.8 },
  };

  private readonly demo: DemoData;
  private readonly tree: WorkspaceTree;

  constructor(words: Copy, demo: DemoData, lanes: Lanes) {
    super('memory', words, lanes);
    this.demo = demo;
    this.tree = new WorkspaceTree(demo.files, Memory.folders);
    this.requireFiledInbox();
  }

  render(): Html {
    const copy = this.copy;
    const { folder, page, links } = Memory.states;
    const shown = this.tree.shown;
    const note = Copy.fill(copy.tree.note, { files: this.demo.files.length, folders: DemoSnapshot.folders.length });
    return html`<section class="memory" id="${this.id}" data-scroll-stage>
      <div data-travel>
        <div class="memory__stage" data-stage>
          ${this.head(copy)}
          <div class="folder" style="--arcs:${TreeArcs.gutter}px">
            <p class="folder__label label" ${Parts.state(folder)}>${copy.tree.label} <span>${note}</span></p>
            <p class="folder__hint" ${Parts.state(page)}>${copy.tree.hint}</p>
            <div class="tree" role="group" aria-label="${copy.tree.label}" style="--rows:${shown.length};--row:${WorkspaceTree.rowHeight}px" data-tree ${Parts.state(links)}>
              <span class="tree__rows" data-figure aria-hidden="true"></span>
              ${this.tree.rows.map((row) => this.row(row, shown.indexOf(row)))}
            </div>
          </div>
        </div>
      </div>
    </section>`;
  }

  /** The row of the inbox says that the inbox is empty, and it opens a record that keeps its original. */
  private requireFiledInbox(): void {
    if (this.demo.inbox) throw new Error('The inbox of the demo workspace holds files. Its row on the page says that it is empty.');
    if (!DemoSnapshot.file(this.demo, Memory.filed).originals?.length) throw new Error(`The record "${Memory.filed}" keeps no original. The row of the inbox opens it.`);
  }

  /** `place` is the place of the row among the rows that show, or -1. */
  private row(row: TreeRow, place: number): Html {
    if (row.file) return this.fileRow(row, row.file, place);
    return row.holds ? this.folderRow(row, place) : this.plainRow(row, place);
  }

  /**
   * The row of a folder: a button that shows and hides the rows of the
   * folder. The script turns it on. A closed folder says how many Markdown
   * files it holds.
   */
  private folderRow(row: TreeRow, place: number): Html {
    const { one, many } = this.copy.tree.holds;
    return html`<button class="tree__row tree__row--folder" type="button" aria-expanded="${String(row.open)}" style="${Memory.placed(row, place)}" disabled${Memory.hidden(place)}>
        ${row.label} <span class="tree__note">${row.holds}<span class="visually-hidden"> ${row.holds === 1 ? one : many}</span></span>
      </button>`;
  }

  /** The row of a file opens it: the page and the arcs of the file follow the row. */
  private fileRow(row: TreeRow, file: DemoFile, place: number): Html {
    const address = WorkspaceTree.addressOf(file.id);
    const links = file.links.map((id) => WorkspaceTree.addressOf(id));
    const shows = place >= 0;
    return html`<input class="tree__pick pick" type="radio" name="file" id="${address}" data-links="${links.join(' ')}" style="${shows ? `grid-row:${place + 1} / ${place + 2}` : ''}"${file.id === Memory.opened ? html` checked` : ''}${shows ? '' : html` disabled hidden`}>
      <label class="tree__row tree__row--file" for="${address}" style="${Memory.placed(row, place)}"${Memory.hidden(place)}>${Memory.fileName(row.label)}</label>
      ${this.sheet(file)}
      <svg class="tree__arcs" width="${TreeArcs.gutter}" aria-hidden="true">${shows ? raw(this.tree.arcsOf(file)) : ''}</svg>`;
  }

  /** A row that does not open: an original that a record keeps, or the inbox with its note. */
  private plainRow(row: TreeRow, place: number): Html {
    const inbox = row.path === Memory.inbox;
    const says = inbox ? html`${row.label}${this.inboxNote()}` : Memory.fileName(row.label);
    return html`<p class="tree__row tree__row--${inbox ? 'inbox' : 'plain'}" style="${Memory.placed(row, place)}"${Memory.hidden(place)}>${says}</p>`;
  }

  /** The name of a file in its row, in two parts: a row that is too narrow cuts the name and keeps the extension. */
  private static fileName(label: string): Html {
    const dot = label.lastIndexOf('.');
    const end = dot > 0 ? dot : label.length;
    return html`<span class="tree__stem">${label.slice(0, end)}</span>${label.slice(end)}`;
  }

  /** The inbox is empty. A link opens a record that came through it. */
  private inboxNote(): Html {
    const { state, filed } = this.copy.tree.inbox;
    return html` <span class="tree__note">${state} ${Memory.opens(WorkspaceTree.addressOf(Memory.filed), filed, 'tree__link')}</span>`;
  }

  private static placed(row: TreeRow, place: number): string {
    return `--depth:${row.depth}${place >= 0 ? `;grid-row:${place + 1};--i:${place}` : ''}`;
  }

  private static hidden(place: number): Html | string {
    return place < 0 ? html` hidden` : '';
  }

  /** A file as a page: where it is, what the coach reads of it, and what it says. */
  private sheet(file: DemoFile): Html {
    const folders = file.path.split('/');
    const name = folders.pop();
    return html`<article class="sheet" aria-label="${name}">
      <div class="sheet__page">
        <p class="sheet__path">${folders.join('/')}/<wbr><b>${name}</b></p>
        ${this.coachPart(file)}
        <div class="sheet__part sheet__part--you">
          ${this.reader('you')}
          ${this.body(file)}
        </div>
      </div>
    </article>`;
  }

  /**
   * What the coach reads of a file before it opens it: its frontmatter, as a
   * list of properties. A file that is always loaded is read in full. Each
   * other file without frontmatter says so.
   */
  private coachPart(file: DemoFile): Html {
    const always = ContextLayers.isAlwaysLoaded(file);
    if (!file.front && !always) return html`<p class="sheet__plain">${this.copy.plain}</p>`;
    return html`<div class="sheet__part sheet__part--coach">
      ${this.reader(always ? 'always' : 'coach')}
      ${file.front ? new Properties(file.front, (id, label) => this.link(id, label)).render() : ''}
    </div>`;
  }

  private reader(reader: Reader): Html {
    const { label, note } = this.copy.readers[reader];
    return html`<p class="sheet__reader label">${label} <span>${note}</span></p>`;
  }

  /**
   * What the page says: the text of a pin, or the title of the page and its
   * headings. A page without a title has the name of its file, as in an
   * editor. The primary document of a dossier lists the documents of the
   * dossier. A record names the originals that it keeps.
   */
  private body(file: DemoFile): Html {
    if (file.body !== undefined) return html`${Memory.blocks(file.body).map((block) => this.block(block))}`;
    const parts = this.tree.partsOf(file);
    if (file.title === undefined && parts.length) {
      return html`<p class="sheet__title">${this.copy.contents}</p>
        <ul class="sheet__outline">${parts.map((part) => html`<li>${this.link(part.id)}</li>`)}</ul>`;
    }
    return html`<p class="sheet__title">${file.title ?? file.id}</p>
      ${this.originals(file.originals ?? [])}
      ${file.sections.length ? html`<ul class="sheet__outline">${file.sections.map((heading) => html`<li>${heading}</li>`)}</ul>` : ''}`;
  }

  /** A paragraph, or a list with its items. */
  private block(block: string | string[]): Html {
    if (typeof block === 'string') return html`<p class="sheet__text">${this.linked(block)}</p>`;
    return html`<ul class="sheet__text sheet__list">${block.map((item) => html`<li>${this.linked(item)}</li>`)}</ul>`;
  }

  /**
   * The blocks of the text of a pin: a paragraph is a string, a list is its
   * items. A line that starts with "- " is an item. Another line goes on with
   * the line before it, and an empty line ends a block.
   */
  static blocks(text: string): (string | string[])[] {
    return text.split(/\n\s*\n/).flatMap((block) => {
      const [paragraph, ...items] = block.split(/^\s*- /m).map((part) => part.trim().replace(/\s*\n\s*/g, ' '));
      return [paragraph, items].filter((part) => part.length);
    });
  }

  private originals(names: string[]): Html | string {
    if (!names.length) return '';
    const { one, many } = this.copy.original;
    return html`<p class="sheet__original">${names.length === 1 ? one : many} <span>${names.join(', ')}</span></p>`;
  }

  /** A text with its wikilinks as links. */
  private linked(text: string): Html[] {
    return Wikilink.pieces(text).map((piece) => (typeof piece === 'string' ? html`${piece}` : this.link(piece.file, piece.label)));
  }

  /** A link to a file of the tree. It shows `label`. It is plain text when the tree does not have the file. */
  private link(file: string, label: string = file): Html {
    const address = this.tree.addressTo(file);
    return address ? Memory.opens(address, label, 'sheet__link') : html`${label}`;
  }

  /** A link that opens a file of the tree. The script turns it on: without the script it is plain text. */
  private static opens(address: string, label: string, name: string): Html {
    return html`<a class="${name}" data-opens="${address}">${label}</a>`;
  }
}
