import type { Browser } from 'playwright';
import type { Viewport } from './ServedSite.ts';

export interface SectionMeasure {
  /** The id of the section, or the name of its element. */
  name: string;
  /** The scroll length of the section in window heights. */
  length: number;
  /** The states that the scroll drives its graphic through. */
  states: number;
  /** The words a reader sees with the page at its top. Text in a closed `<details>` does not count, and text that only a screen reader gets does not. */
  words: number;
  /** All words in the markup of the section. */
  allWords: number;
}

/** The term of the headline that leaves the least room in the headline at one window width. */
export interface HeadlineFit {
  width: number;
  term: string;
  /** The pixels between the end of the term and the end of the headline. A negative number says that the term does not fit. */
  room: number;
}

/**
 * Measures the served main page in a headless browser: for each section its
 * scroll length, graphic states and words, and the room that the terms of the
 * headline have.
 */
export class PageMeasure {
  /** The script needs this long to decide which stages stay in view. */
  private static readonly settleMilliseconds = 600;

  private readonly url: string;
  private readonly browser: Browser;

  constructor(url: string, browser: Browser) {
    this.url = url;
    this.browser = browser;
  }

  /** One row per section and the footer, in the order of the page. */
  async sections(viewport: Viewport): Promise<SectionMeasure[]> {
    const context = await this.browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.goto(this.url);
    await page.waitForTimeout(PageMeasure.settleMilliseconds);
    const rows = await page.evaluate(PageMeasure.rows);
    await context.close();
    return rows;
  }

  /** One row per window width from `from` to `to`: the term of the headline that leaves the least room. */
  async headline(from: number, to: number, height: number): Promise<HeadlineFit[]> {
    const context = await this.browser.newContext({ viewport: { width: from, height }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.goto(this.url);
    await page.evaluate(() => document.fonts.ready);
    const fits: HeadlineFit[] = [];
    for (let width = from; width <= to; width++) {
      await page.setViewportSize({ width, height });
      fits.push({ width, ...(await page.evaluate(PageMeasure.tightestTerm)) });
    }
    await context.close();
    return fits;
  }

  /** Runs in the page. It lays out each term in turn, on one line. */
  private static readonly tightestTerm = (): { term: string; room: number } => {
    const end = document.querySelector('h1')!.getBoundingClientRect().right;
    const rooms = Array.from(document.querySelectorAll<HTMLElement>('[data-rotor] > *'), (term) => {
      const style = term.style.cssText;
      term.style.cssText = 'display: block; white-space: nowrap';
      const range = document.createRange();
      range.selectNodeContents(term);
      const room = end - range.getBoundingClientRect().right;
      term.style.cssText = style;
      return { term: term.textContent ?? '', room };
    });
    return rooms.reduce((tightest, entry) => (entry.room < tightest.room ? entry : tightest));
  };

  /** Runs in the page. A word ends at white space, and where an element ends that does not stand in a line of text. */
  private static readonly rows = (): SectionMeasure[] => {
    const unseen = '.visually-hidden, details:not([open]) > :not(summary)';
    const text = (element: Element, seenOnly: boolean): string => {
      const style = getComputedStyle(element);
      const laidOut = style.display === 'contents' || element.checkVisibility();
      if (seenOnly && (!laidOut || element.matches(unseen))) return ' ';
      const shows = !seenOnly || style.visibility === 'visible';
      const inner = Array.from(element.childNodes, (child) => {
        if (child instanceof Element) return text(child, seenOnly);
        return child instanceof Text && shows ? child.data : ' ';
      });
      const inLine = ['inline', 'contents'].includes(style.display) && !['text', 'br'].includes(element.localName);
      return inLine ? inner.join('') : ` ${inner.join('')} `;
    };
    const words = (section: Element, seenOnly: boolean) => text(section, seenOnly).split(/\s+/).filter(Boolean).length;
    return Array.from(document.querySelectorAll<HTMLElement>('main > section, body > footer'), (section) => ({
      name: section.id || section.localName,
      length: section.getBoundingClientRect().height / window.innerHeight,
      states: section.querySelectorAll('[data-from]').length,
      words: words(section, true),
      allWords: words(section, false),
    }));
  };

  /** The scroll length of the page in window heights: its sections and the footer. */
  static lengthOf(rows: SectionMeasure[]): number {
    return rows.reduce((total, row) => total + row.length, 0);
  }

  /** The rows as a Markdown table, with a row for the whole page. */
  static table(rows: SectionMeasure[]): string {
    const sum = (pick: (row: SectionMeasure) => number) => rows.reduce((total, row) => total + pick(row), 0);
    const total: SectionMeasure = { name: 'page', length: PageMeasure.lengthOf(rows), states: sum((row) => row.states), words: sum((row) => row.words), allWords: sum((row) => row.allWords) };
    const lines = [...rows, total].map((row) => `| ${row.name} | ${Math.round(row.length * 100)} | ${row.states} | ${row.words} | ${row.allWords} |`);
    return ['| section | length (vh) | graphic states | words in view | words in markup |', '| --- | ---: | ---: | ---: | ---: |', ...lines].join('\n');
  }
}
