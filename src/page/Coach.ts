import type { Copy } from '../build/Copy.ts';
import { html, type Html } from '../build/Html.ts';
import type { LaneCopy, LaneGroup, Lanes } from './Lanes.ts';
import { Parts } from './Parts.ts';
import { Section, type HeadCopy, type SectionCopy } from './Section.ts';

export interface CoachCopy extends SectionCopy, HeadCopy {}

/**
 * The section "What a coach is": the lanes of a track, one for each thing a
 * coach needs. A comet runs each lane. A lane that Zato adds ends at the
 * section that shows it.
 */
export class Coach extends Section<CoachCopy> {
  /** The shares of the way of the figure up the window between which each group of lanes runs. */
  private static readonly states: Record<string, { from: number; to: number }> = {
    model: { from: 0, to: 0.3 },
    zato: { from: 0.22, to: 1 },
  };

  private readonly lanes: Lanes;
  private readonly sections: Section[];

  /** `sections` are the sections of the lanes that Zato adds. */
  constructor(words: Copy, lanes: Lanes, sections: Section[]) {
    super('coach', words);
    this.lanes = lanes;
    this.sections = sections;
  }

  render(): Html {
    const copy = this.copy;
    return html`<section class="coach" id="${this.id}" data-tone="mist" data-scroll-stage>
      <div data-travel>
        <div class="coach__stage" data-stage>
          ${this.head(copy)}
          <div class="lanes" data-figure>
            ${this.lanes.groups.map((group) => this.group(group))}
          </div>
        </div>
      </div>
    </section>`;
  }

  private group(group: LaneGroup): Html {
    const range = Coach.states[group.state];
    if (!range) throw new Error(`The lanes have no state "${group.state}".`);
    return html`<div class="lanes__group lanes__group--${group.state}" ${Parts.state({ name: group.state, ...range })}>
      <p class="lanes__from">${group.from}</p>
      <ol class="lanes__list">
        ${group.lanes.map((lane, index) => this.track(lane, index))}
      </ol>
    </div>`;
  }

  private track(lane: LaneCopy, index: number): Html {
    const section = this.sections.find((candidate) => candidate.id === lane.id);
    return html`<li class="lane" style="--i:${index}">
      <p class="lane__name label">${this.lanes.glyph(lane.id)}${lane.name}</p>
      <p class="lane__line">${lane.line}</p>
      ${section ? html`<a class="lane__to" href="#${section.id}">${section.menu}${Coach.arrow()}</a>` : ''}
      <span class="lane__run" aria-hidden="true"><span class="lane__comet"><span class="lane__tail"></span></span></span>
    </li>`;
  }

  private static arrow(): Html {
    return html`<svg class="lane__arrow" viewBox="0 0 10 12" aria-hidden="true"><path d="M5 1v10M1 7l4 4 4-4"/></svg>`;
  }
}
