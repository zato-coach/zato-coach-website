import { Copy, type LinkCopy } from '../build/Copy.ts';
import { html, type Html } from '../build/Html.ts';
import type { Document } from './Document.ts';
import type { Footer } from './Footer.ts';
import type { Header } from './Header.ts';

/** A part of the text of a legal page: a paragraph, or a heading. */
export type LegalBlock = string | { heading: string };

export interface LegalPageCopy {
  link: string;
  title: string;
  description: string;
  /** The language of the title and the text, when it is not the language of the site. */
  lang?: string;
  /** The text of the page: its paragraphs and headings, or one paragraph. */
  body?: string | (LegalBlock | null)[];
}

interface LegalCopy {
  /** The title of the document of a page: `{title}` is the title of the page. */
  document_title: string;
  /** The link back to the main page. The lockup of the header points there too. */
  back: LinkCopy;
  pages: LegalPageCopy[];
}

export interface RenderedPage {
  file: string;
  html: string;
}

/** The pages next to the main page: Impressum and privacy. Plain pages without the script. A page is built when it has text. */
export class LegalPages {
  private static readonly copyFile = 'legal';
  /** A language tag: `de`, or `en-GB`. */
  private static readonly languageTag = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

  private readonly words: Copy;
  private readonly copy: LegalCopy;
  private readonly frame: Document;
  private readonly header: Header;
  private readonly footer: Footer;

  constructor(words: Copy, frame: Document, header: Header, footer: Footer) {
    this.words = words;
    this.copy = words.load<LegalCopy>(LegalPages.copyFile);
    this.frame = frame;
    this.header = header;
    this.footer = footer;
  }

  /** Stops when a page has no text: the published site has each of the pages. */
  static requireText(words: Copy): void {
    const pages = words.load<LegalCopy>(LegalPages.copyFile).pages;
    const unwritten = words.within(LegalPages.copyFile, () => pages.filter((page) => !LegalPages.hasText(page))).map((page) => page.title);
    if (unwritten.length) throw new Error(`content/${LegalPages.copyFile}.yaml has no text (body) for: ${unwritten.join(', ')}. The site is not built for a publish without it.`);
  }

  /** A link to each page that has text, with the title of the page as its label. The footer shows these links. */
  static links(words: Copy): LinkCopy[] {
    const copy = words.load<LegalCopy>(LegalPages.copyFile);
    return words.within(LegalPages.copyFile, () => LegalPages.written(copy)).map((page) => ({ label: page.title, link: page.link }));
  }

  /**
   * The parts of the text of a page, in their order. An empty item of `body`
   * is no part. An item that is no paragraph and no heading is an error.
   */
  static blocks(page: LegalPageCopy): LegalBlock[] {
    const blocks = [page.body ?? []].flat().filter((item) => item !== null && item !== '') as LegalBlock[];
    const unknown = blocks.filter((block) => typeof block !== 'string' && (typeof block.heading !== 'string' || !block.heading));
    if (unknown.length) throw new Error(`The text (body) of "${page.title}" has an item that is no paragraph and no heading. ${LegalPages.fault(unknown[0])} A heading is "heading: The heading".`);
    return blocks;
  }

  /** What a message says of an item of `body` that is no paragraph and no heading. YAML reads a line with ": " in it or ":" at its end as a key and its value. */
  private static fault(item: unknown): string {
    const keys = typeof item === 'object' && !Array.isArray(item) ? Object.keys(item as object) : [];
    if (!keys.length) return `The item is ${JSON.stringify(item)}.`;
    return `The item has the ${keys.length > 1 ? 'keys' : 'key'} ${keys.map((key) => `"${key}"`).join(', ')}: a paragraph with ": " in it or ":" at its end goes in quotes or after "- |".`;
  }

  /** A page has text when it has a paragraph. */
  static hasText(page: LegalPageCopy): boolean {
    return LegalPages.blocks(page).some((block) => typeof block === 'string');
  }

  /** Each page that has text. */
  render(): RenderedPage[] {
    return this.words.within(LegalPages.copyFile, () => LegalPages.written(this.copy).map((page) => this.page(page)));
  }

  private page(page: LegalPageCopy): RenderedPage {
    const home = this.words.link(this.copy.back.link);
    const file = this.words.link(page.link);
    const body = html`${this.header.render(home)}
<main class="plain">
  <div class="plain__text"${LegalPages.language(page)}>
    <h1 class="plain__title">${page.title}</h1>
    ${this.text(page)}
  </div>
  <p><a class="link" href="${home}">${this.copy.back.label}</a></p>
</main>
${this.footer.render()}`;
    const head = { title: Copy.fill(this.copy.document_title, { title: page.title }), description: page.description, file, plain: true };
    return { file, html: this.frame.render(head, body) };
  }

  /** The pages that have text. A page without text is not built and has no link. */
  private static written(copy: LegalCopy): LegalPageCopy[] {
    return copy.pages.filter((page) => LegalPages.hasText(page));
  }

  /** The attribute that names the language of a page, when the copy gives it one. */
  private static language(page: LegalPageCopy): Html | string {
    if (page.lang === undefined) return '';
    if (!LegalPages.languageTag.test(page.lang)) throw new Error(`The language (lang) of "${page.title}" is "${page.lang}". It is a language tag: de, or en-GB.`);
    return html` lang="${page.lang}"`;
  }

  /** The text of a page. A paragraph keeps its line breaks, and its links work. */
  private text(page: LegalPageCopy): Html[] {
    return LegalPages.blocks(page).map((block) =>
      typeof block === 'string' ? html`<p class="plain__body">${this.words.text(block)}</p>` : html`<h2 class="plain__heading">${block.heading}</h2>`,
    );
  }
}
