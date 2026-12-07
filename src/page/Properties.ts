import { parse } from 'yaml';
import { html, type Html } from '../build/Html.ts';
import { Wikilink } from '../build/Wikilink.ts';
import { Days } from './Days.ts';

/**
 * The frontmatter of a file as a list of its properties, in the order of the
 * file. Each one has its name as the file has it, and its value by its type:
 * a day is a date, a wikilink is a link to the file it names, a list of words
 * is a row of tags, and the status is a mark.
 */
export class Properties {
  private static readonly day = /^\d{4}-\d{2}-\d{2}$/;
  private static readonly status = 'status';

  private readonly entries: [string, unknown][];
  private readonly linkTo: (file: string, label: string) => Html;

  /** `front` is the frontmatter as the file has it. `linkTo` gives the link to the file that a wikilink names, with what the wikilink shows. */
  constructor(front: string, linkTo: (file: string, label: string) => Html) {
    this.entries = Object.entries(parse(front) as Record<string, unknown>);
    this.linkTo = linkTo;
  }

  render(): Html {
    return html`<dl class="props">
      ${this.entries.map(([name, value]) => html`<div class="props__row"><dt>${name}</dt><dd>${this.value(name, value)}</dd></div>`)}
    </dl>`;
  }

  private value(name: string, value: unknown): Html {
    if (Array.isArray(value)) return this.list(value.map((item) => Properties.flat(item)));
    const text = Properties.flat(value);
    const link = this.link(text);
    if (link) return link;
    if (Properties.day.test(text)) return html`<time datetime="${text}">${Days.withYear(text)}</time>`;
    if (name === Properties.status) return html`<span class="props__status" data-status="${text}">${text}</span>`;
    return html`${text}`;
  }

  /** A list of wikilinks is a list of links. Each other list is a row of tags. */
  private list(items: string[]): Html {
    const links = items.map((item) => this.link(item));
    if (items.length && links.every((link) => link)) return html`<ul class="props__links">${links.map((link) => html`<li>${link}</li>`)}</ul>`;
    return html`<ul class="props__tags">${items.map((item) => html`<li>${item}</li>`)}</ul>`;
  }

  /** The link of a value that is a wikilink. */
  private link(text: string): Html | undefined {
    const link = Wikilink.whole(text);
    return link && this.linkTo(link.file, link.label);
  }

  private static flat(value: unknown): string {
    return String(value ?? '')
      .replace(/\s+/g, ' ')
      .trim();
  }
}
