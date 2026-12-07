import { LegalPages } from '../page/LegalPages.ts';
import type { Copy, LinkCopy } from './Copy.ts';

/** A link of a section of the file: its label, a named link of the site, and what the link is. */
interface LlmsLinkCopy extends LinkCopy {
  note: string;
}

interface LlmsSectionCopy {
  title: string;
  links: LlmsLinkCopy[];
}

interface LlmsCopy {
  title: string;
  summary: string;
  sections: LlmsSectionCopy[];
  legal: { title: string; notes: Record<string, string> };
}

/** The file `llms.txt` for LLMs and agents: Markdown with a title, a summary and a list of links for each section. */
export class LlmsText {
  private static readonly copyFile = 'llms';

  private readonly words: Copy;
  private readonly copy: LlmsCopy;
  /** The address of the site, with a slash at the end. */
  private readonly base: string;

  constructor(words: Copy, base: string) {
    this.words = words;
    this.copy = words.load<LlmsCopy>(LlmsText.copyFile);
    this.base = base;
  }

  render(): string {
    return this.words.within(LlmsText.copyFile, () => {
      const sections = [...this.copy.sections, ...this.legal()].map((section) => this.section(section));
      return [`# ${this.copy.title}`, `> ${this.copy.summary}`, ...sections].join('\n\n') + '\n';
    });
  }

  /** The Legal section: a link to each legal page that has text. Without such a page there is no section. */
  private legal(): LlmsSectionCopy[] {
    const links = LegalPages.links(this.words).map(({ label, link }) => {
      const note = this.copy.legal.notes[link];
      if (!note) throw new Error(`legal.notes has no note for the page "${link}".`);
      return { label, link, note };
    });
    return links.length ? [{ title: this.copy.legal.title, links }] : [];
  }

  private section({ title, links }: LlmsSectionCopy): string {
    return [`## ${title}`, '', ...links.map((entry) => `- [${entry.label}](${this.address(entry.link)}): ${entry.note}`)].join('\n');
  }

  /** The full address of a named link: a page of the site gets the address of the site, because the file is read outside the page. */
  private address(target: string): string {
    return new URL(this.words.link(target), this.base).href;
  }
}
