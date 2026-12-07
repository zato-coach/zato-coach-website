import type { Copy, LinkCopy } from '../build/Copy.ts';
import { html, type Html } from '../build/Html.ts';
import { Section, type SectionCopy } from './Section.ts';

interface OpenSourceCopy extends SectionCopy {
  kicker: string;
  headline: string[];
  facts: { term: string; value: string }[];
  actions: { primary: LinkCopy; secondary: LinkCopy };
}

/** The block that says what is open and what is yours: a headline and a sheet of facts. */
export class OpenSource extends Section<OpenSourceCopy> {
  constructor(words: Copy) {
    super('open-source', words);
  }

  render(): Html {
    const copy = this.copy;
    const { primary, secondary } = copy.actions;
    return html`<section class="open-source" id="${this.id}" data-tone="mist">
      <div class="open-source__inner">
        <div class="open-source__head">
          <p class="eyebrow label">${copy.kicker}</p>
          <h2 class="head__title">${copy.headline.map((line) => html`<span class="open-source__line">${line} </span>`)}</h2>
          <p class="open-source__actions">
            <a class="button" href="${this.words.link(primary.link)}">${primary.label}</a>
            <a class="link" href="${this.words.link(secondary.link)}">${secondary.label}</a>
          </p>
        </div>
        <dl class="facts">
          ${copy.facts.map((fact) => html`<div class="facts__row"><dt class="label">${fact.term}</dt><dd>${fact.value}</dd></div>`)}
        </dl>
      </div>
    </section>`;
  }
}
