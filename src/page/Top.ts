import { Copy, type LinkCopy } from '../build/Copy.ts';
import { html, type Html } from '../build/Html.ts';
import { AgentHead } from './AgentHead.ts';
import { Data } from './Data.ts';
import type { SiteCopy } from './Document.ts';
import type { LapFigure } from './LapFigure.ts';
import { Parts } from './Parts.ts';
import { Section, type SectionCopy } from './Section.ts';

export interface TopCopy extends SectionCopy {
  headline_stem: string;
  headline_terms: string[];
  lead: string;
  lead_strong: string;
  facts: string[];
  actions: { primary: LinkCopy; more: LinkCopy[] };
  figure: { caption: string; alt: string };
}

/** The first screen: the promise, and the mark that runs one lap. The agent stands in the mark. */
export class Top extends Section<TopCopy> {
  private readonly figure: LapFigure;
  private readonly platforms: string;

  constructor(words: Copy, figure: LapFigure) {
    super('top', words);
    this.figure = figure;
    this.platforms = Data.platformList(words);
  }

  render(): Html {
    const copy = this.copy;
    const { primary, more } = copy.actions;
    const motion = this.words.load<SiteCopy>('site').motion;
    return html`<section class="top" id="${this.id}">
      <div class="top__head">
        <div class="top__title">
          <h1 class="top__headline" aria-label="${copy.headline_stem} ${copy.headline_terms[0]}">
            <span aria-hidden="true">${copy.headline_stem}</span>
            <span class="rotor" data-rotor aria-hidden="true">
              ${copy.headline_terms.map((term) => html`<span class="rotor__term">${term}</span>`)}
            </span>
          </h1>
          <div class="top__pause"><span aria-hidden="true">${copy.headline_stem}</span>${Parts.motionToggle(motion)}</div>
        </div>
        <p class="top__lead">${this.words.text(copy.lead)} <strong>${copy.lead_strong}</strong></p>
      </div>
      <figure class="top__figure">
        <div class="lap" data-lap>${this.figure.body(this.figure.svg(Copy.described(copy.figure.alt)), this.figure.labels(), AgentHead.render(this.figure))}</div>
        <figcaption class="top__caption">${copy.figure.caption}</figcaption>
      </figure>
      <div class="top__more">
        <ul class="top__facts">
          ${copy.facts.map((fact) => html`<li>${Copy.fill(fact, { platforms: this.platforms })}</li>`)}
        </ul>
        <p class="top__actions">
          <a class="button" href="${this.words.link(primary.link)}">${primary.label}</a>
          <span class="top__links">${more.map((action) => html`<a class="link" href="${this.words.link(action.link)}">${action.label}</a>`)}</span>
        </p>
      </div>
    </section>`;
  }
}
