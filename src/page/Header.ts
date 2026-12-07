import { readFileSync } from 'node:fs';
import { html, raw, type Html } from '../build/Html.ts';
import type { SiteCopy } from './Document.ts';

export interface MenuEntry {
  id: string;
  label: string;
  /** A second, quiet label next to the first. */
  note?: string;
}

/** The header: lockup, link to the repository, section menu. */
export class Header {
  /** The GitHub mark: the path of the icon `mark-github-16` of Octicons 19.15.0 (github.com/primer/octicons, MIT License, copyright GitHub Inc.). */
  private static readonly githubIcon =
    'M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z';

  /** What the header changes in the lockup file: the link has the label, and CSS has the two colours. */
  private static readonly lockupChanges: [from: string, to: string][] = [
    [' role="img" aria-label="Zato"', ' class="lockup" aria-hidden="true"'],
    ['fill="#0E6F78"', 'class="lockup__mark"'],
    ['stroke="#132326"', 'stroke="currentColor"'],
  ];

  private readonly copy: SiteCopy;
  private readonly repository: string;
  private readonly lockup: Html;

  constructor(copy: SiteCopy, repository: string, lockupFile: string) {
    this.copy = copy;
    this.repository = repository;
    this.lockup = Header.lockupOf(lockupFile);
  }

  /** `home` is where the lockup links to. Without menu entries the header has no menu. */
  render(home: string, menu: MenuEntry[] = []): Html {
    return html`<header class="header" data-header>
      <a class="header__home" href="${home}" aria-label="${this.copy.home_label}">${this.lockup}</a>
      <div class="header__tools">
        <a class="header__icon" href="${this.repository}" aria-label="${this.copy.repository_label}">
          <svg viewBox="0 0 16 16" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="${Header.githubIcon}"/></svg>
        </a>
        ${menu.length ? this.menuButton() : ''}
      </div>
      ${menu.length ? this.menu(menu) : ''}
    </header>`;
  }

  private menuButton(): Html {
    return html`<button class="header__icon header__menu-button" type="button" popovertarget="site-menu" aria-label="${this.copy.menu_label}">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" d="M4 7.5H20M4 12H20M4 16.5H20"/></svg>
    </button>`;
  }

  private menu(entries: MenuEntry[]): Html {
    return html`<nav class="menu" id="site-menu" popover aria-label="${this.copy.menu_label}" data-menu>
      <ol class="menu__list">
        ${entries.map((entry) => html`<li><a href="#${entry.id}"><span>${entry.label}</span>${entry.note ? html`<span class="menu__note">${entry.note}</span>` : ''}</a></li>`)}
      </ol>
    </nav>`;
  }

  /**
   * The lockup file without its title and its comments, and with its label
   * and its two colours handed over. A file that does not have one of these
   * three stops the build: the styles of the header would not reach it.
   */
  private static lockupOf(file: string): Html {
    let svg = readFileSync(file, 'utf8').replace(/<title>.*?<\/title>/, '').replace(/<!--.*?-->/gs, '');
    for (const [from, to] of Header.lockupChanges) {
      if (!svg.includes(from)) throw new Error(`The lockup ${file} does not have ${from.trim()}. The header puts ${to.trim()} in its place.`);
      svg = svg.replace(from, to);
    }
    return raw(svg.trim());
  }
}
