import type { Copy } from '../build/Copy.ts';
import { html, type Html } from '../build/Html.ts';
import type { LaneMark, Lanes } from './Lanes.ts';

export interface SectionCopy {
  /** The label of the section in the menu. */
  menu: string;
}

export interface HeadCopy {
  kicker?: string;
  headline: string;
  lead: string;
}

/**
 * A section of the main page. Its id is the name of its copy file. A section
 * that shows a lane of "What a coach is" carries the name and the glyph of
 * that lane.
 */
export abstract class Section<C extends SectionCopy = SectionCopy> {
  readonly id: string;
  protected readonly words: Copy;
  protected readonly copy: C;
  protected readonly lane?: LaneMark;

  /** With `lanes`, the section shows the lane that has its id. */
  protected constructor(id: string, words: Copy, lanes?: Lanes) {
    this.id = id;
    this.words = words;
    this.copy = words.load<C>(id);
    this.lane = lanes?.mark(id);
  }

  get menu(): string {
    if (!this.copy.menu) throw new Error('The copy has no label for the menu (menu).');
    return this.copy.menu;
  }

  /** A second, quiet label in the menu: the name of the lane. */
  get menuNote(): string | undefined {
    return this.lane?.name;
  }

  abstract render(): Html;

  /**
   * Kicker, headline and lead. With a lane, the name of the lane is the kicker
   * and its glyph stands in front. `tag` goes behind the headline. A head
   * `inColumn` stands beside the graphic of its section: its lead stays below
   * the headline.
   */
  protected head(copy: HeadCopy, tag = '', inColumn = false): Html {
    return html`<header class="head${inColumn ? ' head--column' : ''}">
      <p class="eyebrow label">${this.lane?.glyph ?? ''}${this.lane?.name ?? copy.kicker}</p>
      <h2 class="head__title">${copy.headline}${tag ? html` <span class="head__tag label">${tag}</span>` : ''}</h2>
      <p class="head__lead">${this.words.text(copy.lead)}</p>
    </header>`;
  }
}
