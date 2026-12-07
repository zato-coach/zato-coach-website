import type { Copy, LinkCopy } from '../build/Copy.ts';
import { html, type Html } from '../build/Html.ts';
import { LegalPages } from './LegalPages.ts';

/** A person that the copyright line names: the name as the line has it, and the link to the LinkedIn page of that person. */
interface PersonCopy extends LinkCopy {
  name: string;
}

interface FooterCopy {
  note: string;
  license: string;
  links: LinkCopy[];
  copyright: string;
  /** The people that the copyright line names, in the order of the line. */
  people: PersonCopy[];
}

/** The footer of every page. */
export class Footer {
  private static readonly copyFile = 'footer';
  /**
   * The LinkedIn mark: the path of the icon `linkedin` of Bootstrap Icons 1.13.2
   * (github.com/twbs/icons, MIT License, copyright The Bootstrap Authors).
   * The mark is a trademark of LinkedIn.
   */
  private static readonly linkedInIcon =
    'M0 1.146C0 .513.526 0 1.175 0h13.65C15.474 0 16 .513 16 1.146v13.708c0 .633-.526 1.146-1.175 1.146H1.175C.526 16 0 15.487 0 14.854zm4.943 12.248V6.169H2.542v7.225zm-1.2-8.212c.837 0 1.358-.554 1.358-1.248-.015-.709-.52-1.248-1.342-1.248S2.4 3.226 2.4 3.934c0 .694.521 1.248 1.327 1.248zm4.908 8.212V9.359c0-.216.016-.432.08-.586.173-.431.568-.878 1.232-.878.869 0 1.216.662 1.216 1.634v3.865h2.401V9.25c0-2.22-1.184-3.252-2.764-3.252-1.274 0-1.845.7-2.165 1.193v.025h-.016l.016-.025V6.169h-2.4c.03.678 0 7.225 0 7.225z';

  private readonly words: Copy;
  private readonly copy: FooterCopy;
  /** The links of the footer copy, then a link to each legal page that has text. */
  private readonly links: LinkCopy[];

  constructor(words: Copy) {
    this.words = words;
    this.copy = words.load<FooterCopy>(Footer.copyFile);
    this.links = [...this.copy.links, ...LegalPages.links(words)];
  }

  render(): Html {
    const copy = this.copy;
    return this.words.within(Footer.copyFile, () => html`<footer class="footer" data-tone="dark">
      <p class="footer__note">${this.words.text(copy.note)}</p>
      <ul class="footer__links">
        ${this.links.map((entry) => html`<li><a href="${this.words.link(entry.link)}">${entry.label}</a></li>`)}
      </ul>
      <p class="footer__license">${this.words.text(copy.license)}</p>
      <p class="footer__copyright">${this.copyright()}</p>
    </footer>`);
  }

  /** The copyright line. After the name of each person comes the LinkedIn mark, as a link to the page of that person. */
  private copyright(): (string | Html)[] {
    const parts: (string | Html)[] = [];
    let rest = this.copy.copyright;
    for (const person of this.copy.people) {
      const at = rest.indexOf(person.name);
      if (at < 0) throw new Error(`The copyright line (copyright) does not have the name "${person.name}" of a person (people), or it has the names in another order. The people are in the order of the line.`);
      parts.push(rest.slice(0, at), this.person(person));
      rest = rest.slice(at + person.name.length);
    }
    return [...parts, rest];
  }

  private person(person: PersonCopy): Html {
    const mark = html`<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="${Footer.linkedInIcon}"/></svg>`;
    return html`<span class="footer__person">${person.name}<a class="footer__profile" href="${this.words.link(person.link)}" aria-label="${person.label}">${mark}</a></span>`;
  }
}
