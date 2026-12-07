import { Copy } from '../build/Copy.ts';
import { DemoSnapshot, type DemoData } from '../build/DemoSnapshot.ts';
import { html, type Html } from '../build/Html.ts';
import { BrandMark } from '../lib/BrandMark.ts';
import type { Lanes } from './Lanes.ts';
import { Parts, type StateRange } from './Parts.ts';
import { Ride } from './Ride.ts';
import { Section, type SectionCopy } from './Section.ts';

export interface DataCopy extends SectionCopy {
  headline: string;
  lead: string;
  platforms: { names: string[]; more: string; current: string; note: string };
  figure: {
    alt: string;
    platform: { ride: string; totals: string; workout: string; change: string; caption: string };
    coach: string;
    lanes: Record<'read' | 'back' | 'keep', string>;
    workspace: { label: string; says: string; caption: string };
  };
}

/**
 * The section "Your platforms": what is where. The ride stays on the platform,
 * minute by minute. The coach reads it, writes one session document into the
 * workspace and changes a planned workout on the platform.
 */
export class Data extends Section<DataCopy> {
  /** How many marks run along a lane while the coach reads, and while it writes. */
  private static readonly packets = { read: 6, back: 1, keep: 1 };
  /** The shares of the way of the figure up the window between which each state draws. */
  private static readonly states: Record<'read' | 'keep' | 'back', StateRange> = {
    read: { name: 'read', from: 0, to: 0.42 },
    keep: { name: 'keep', from: 0.46, to: 0.7 },
    back: { name: 'back', from: 0.72, to: 0.96 },
  };

  private readonly demo: DemoData;
  private readonly ride: Ride;

  constructor(words: Copy, demo: DemoData, lanes: Lanes) {
    super('data', words, lanes);
    this.demo = demo;
    this.ride = new Ride(demo.review);
  }

  /** The names of the platforms in one line: `{platforms}` in a text of another section. */
  static platformList(words: Copy): string {
    return words.within('data', () => words.load<DataCopy>('data').platforms.names.join(', '));
  }

  render(): Html {
    const copy = this.copy;
    return html`<section class="data" id="${this.id}" data-tone="mist" data-scroll-stage>
      <div data-travel>
        <div class="data__stage" data-stage>
          ${this.head(copy)}
          <div class="flow" data-figure>
            <p class="visually-hidden">${Copy.described(copy.figure.alt)}</p>
            ${this.platform()}
            <div class="pipe pipe--platform" aria-hidden="true">${this.pipeLane('read')}${this.pipeLane('back')}</div>
            <p class="flow__coach label" aria-hidden="true">${Data.mark()}<span>${copy.figure.coach}</span></p>
            <div class="pipe pipe--workspace" aria-hidden="true">${this.pipeLane('keep')}</div>
            ${this.workspace()}
          </div>
          <p class="data__note">${this.words.text(copy.platforms.note)}</p>
        </div>
      </div>
    </section>`;
  }

  /** The platforms as a list that stays open, and what the platform of the example holds. */
  private platform(): Html {
    const { names, more, current } = this.copy.platforms;
    if (!names.includes(current)) throw new Error(`The platform of the demo workspace (current: ${current}) is not in the list of the platforms (names).`);
    const copy = this.copy.figure.platform;
    const review = this.demo.review;
    const totals = Copy.fill(copy.totals, { minutes: review.minutes, load: review.load });
    return html`<div class="flow__side flow__side--platform">
      <ul class="flow__names">
        ${names.map((name) => html`<li${name === current ? html` aria-current="true"` : ''}>${name}</li>`)}
        <li class="flow__more">${more}</li>
      </ul>
      <div class="flow__box">
        <p class="flow__label label">${Copy.fill(copy.ride, { day: review.rideDay })} <span>${totals}</span></p>
        ${this.minutes()}
        <div class="flow__back">
          <p class="flow__label label">${Copy.fill(copy.workout, this.ride.values)}</p>
          <p class="flow__says">${Copy.fill(copy.change, this.ride.values)}</p>
        </div>
      </div>
      <p class="flow__caption">${copy.caption}</p>
    </div>`;
  }

  /** The ride as the platform has it: one mark per minute. The minutes of an interval are taller. */
  private minutes(): Html {
    const marks = Array.from({ length: this.ride.minutes }, (_, minute) => {
      const hard = this.ride.isHardMinute(minute);
      return html`<i class="minutes__mark${hard ? ' minutes__mark--hard' : ''}" style="--i:${minute}"></i>`;
    });
    return html`<span class="minutes" aria-hidden="true" style="--n:${this.ride.minutes}">${marks}</span>`;
  }

  /** One direction between the coach and a place: its name, a line, and the marks that run along it. */
  private pipeLane(name: 'read' | 'back' | 'keep'): Html {
    const count = Data.packets[name];
    const marks = Array.from({ length: count }, (_, index) => html`<i style="--i:${index}"></i>`);
    return html`<p class="pipe__lane pipe__lane--${name}" ${Parts.state(Data.states[name])}>
      <span class="pipe__label">${this.copy.figure.lanes[name]}</span>
      <span class="pipe__line" style="--n:${count}">${marks}</span>
    </p>`;
  }

  /** What the workspace keeps of the ride: the session document of the review, with a sentence of its summary. */
  private workspace(): Html {
    const copy = this.copy.figure.workspace;
    const session = DemoSnapshot.file(this.demo, this.demo.review.id);
    return html`<div class="flow__side flow__side--workspace">
      <p class="flow__place label">${copy.label}</p>
      <div class="flow__file">${Parts.note(session.path, copy.says)}</div>
      <p class="flow__caption">${copy.caption}</p>
    </div>`;
  }

  private static mark(): Html {
    return html`<svg class="flow__mark" viewBox="0 0 ${BrandMark.boxSize} ${BrandMark.boxSize}" aria-hidden="true"><path d="${BrandMark.fullCut}"/></svg>`;
  }
}
