import { Copy } from '../build/Copy.ts';
import { DemoSnapshot, type DemoData } from '../build/DemoSnapshot.ts';
import { html, type Html } from '../build/Html.ts';
import { BrandMark } from '../lib/BrandMark.ts';
import type { SiteCopy } from './Document.ts';
import type { LapFigure, Station } from './LapFigure.ts';
import { LoopFigure, type StageCopy } from './LoopFigure.ts';
import { Parts } from './Parts.ts';
import { Ride } from './Ride.ts';
import { Section, type SectionCopy } from './Section.ts';

interface Step {
  station: string;
  name?: string;
  note?: string;
  example: string;
}

/** How the script runs a step. It reads this from the page. */
interface StepRun {
  /** The share of the travel distance at which the step starts. */
  from: number;
  /** The lap fraction at which the head of the comet is when the step starts. */
  head: number;
  /** The station that lights while the step is on. */
  lights: string;
}

interface ScopeRow {
  name: string;
  progress: number;
  example: string;
}

export interface LoopCopy extends SectionCopy {
  eyebrow: string;
  headline: string;
  lead: string;
  mark_note: string;
  steps: Step[];
  stage: StageCopy;
  scopes: { title: string; commands: { plan: string; review: string }; turn: { previous: string; next: string }; caption: string; rows: ScopeRow[] };
}

/**
 * The loop section: a stage that stays in view while the scroll position runs
 * one lap on it. Each step of the lap is one state of the stage and one line.
 */
export class Loop extends Section<LoopCopy> {
  /** The slots of the wheel of the scopes. The styles have one turn for each: `scopes-turn` in `loop.css`. */
  private static readonly wheelSlots = 5;

  private readonly figure: LapFigure;
  private readonly stations: Station[];
  private readonly demo: DemoData;
  /** What the examples of the steps say about the demo athlete: the race of the season as `{race}`, the title of the pin of the review as `{pin_title}`, and the values of the ride. */
  private readonly values: Record<string, string | number | undefined>;

  constructor(words: Copy, figure: LapFigure, stations: Station[], demo: DemoData) {
    super('loop', words);
    this.figure = figure;
    this.stations = stations;
    this.demo = demo;
    this.values = { ...new Ride(demo.review).values, race: demo.season.race.name, pin_title: DemoSnapshot.file(demo, DemoSnapshot.reviewPin).title };
  }

  render(): Html {
    this.requireScopesFillWheel();
    const copy = this.copy;
    const runs = this.runs();
    return html`<section class="loop" id="${this.id}" data-tone="dark">
      <div class="loop__travel" data-travel>
        <div class="loop__stage" data-stage>
          <div class="loop__text">
            <p class="eyebrow label">${copy.eyebrow}</p>
            <h2 class="loop__headline">${copy.headline}</h2>
            <p class="loop__lead">${this.words.text(copy.lead)} <strong>${copy.mark_note}</strong></p>
            <ol class="steps">
              ${copy.steps.map((step) => this.step(step, runs[step.station]))}
            </ol>
          </div>
          ${new LoopFigure(copy.stage, this.figure, this.stations, this.demo).render()}
        </div>
      </div>
      ${this.scopes()}
    </section>`;
  }

  /**
   * How the script runs each step. The comet stands at the start while the
   * plan draws the ride, runs the ride, stands at the review, and runs to the
   * end of the mark.
   */
  private runs(): Record<string, StepRun> {
    return {
      plan: { from: 0, head: 0, lights: 'plan' },
      train: { from: 0.16, head: 0, lights: 'train' },
      review: { from: 0.44, head: 0.5, lights: 'review' },
      learn: { from: 0.62, head: 0.5, lights: 'learn' },
      next: { from: 0.84, head: this.figure.track.markEnd, lights: 'plan' },
    };
  }

  private step(step: Step, run?: StepRun): Html {
    if (!run) throw new Error(`The loop has no step "${step.station}".`);
    const station = this.station(step.station);
    return html`<li class="step" data-step="${step.station}" data-from="${run.from}" data-head="${run.head}" data-lights="${run.lights}">
      <p class="step__name label">${step.name ?? station?.name} <span>${step.note ?? station?.note}</span></p>
      <p class="step__example">${this.words.text(Copy.tied(Copy.fill(step.example, this.values)))}</p>
    </li>`;
  }

  private station(id: string): Station | undefined {
    return this.stations.find((candidate) => candidate.id === id);
  }

  /**
   * The scopes inside a track: the command that plans is on its upper
   * straight, the command that reviews on its lower one. As built the scopes
   * are a row. When motion may run, the styles make the row a wheel that turns
   * to the left: a second copy of the row follows the first one, so that a
   * scope that leaves on the left comes back on the right. A hand can turn
   * the wheel too (`src/client/ScopeWheel.ts`): the two buttons at the ends of
   * the track are for that, and the styles give them a box only while the
   * scopes are a wheel.
   */
  private scopes(): Html {
    const scopes = this.copy.scopes;
    const rows = scopes.rows.map((row) => this.scope(row));
    return html`<div class="scopes">
      <h3 class="scopes__title">${scopes.title}</h3>
      ${Parts.motionToggle(this.words.load<SiteCopy>('site').motion)}
      <div class="scopes__track">
        ${Loop.command(scopes.commands.plan)}
        ${Loop.turn(-1, scopes.turn.previous)}
        <div class="scopes__wheel">
          <div class="scopes__window" data-wheel>
            <div class="scopes__row" data-wheel-row>
              <ul class="scopes__list">${rows}</ul>
              <ul class="scopes__list" aria-hidden="true">${rows}</ul>
            </div>
          </div>
        </div>
        ${Loop.turn(1, scopes.turn.next)}
        ${Loop.command(scopes.commands.review)}
      </div>
      <p class="scopes__caption">${scopes.caption}</p>
    </div>`;
  }

  private requireScopesFillWheel(): void {
    const scopes = this.copy.scopes.rows.length;
    if (scopes !== Loop.wheelSlots) throw new Error(`The wheel of the scopes has ${Loop.wheelSlots} slots. The copy has ${scopes} scopes.`);
  }

  private static command(name: string): Html {
    return html`<p class="scopes__command"><code>${name}</code></p>`;
  }

  /** A button that turns the wheel by one scope: back, or on. */
  private static turn(by: -1 | 1, name: string): Html {
    return html`<button class="scopes__turn" type="button" data-turn="${by}"><span class="visually-hidden">${name}</span></button>`;
  }

  /** One scope: the running lap of that scope as a small mark, its name, a few words. */
  private scope(row: ScopeRow): Html {
    const track = this.figure.track;
    return html`<li class="scope">
      <svg class="scope__lap" viewBox="0 0 64 64" aria-hidden="true">
        <g transform="${BrandMark.frameTransform}">
          <path class="lap__lane" d="${track.lanePath(0, 72)}"/>
          <path class="lap__comet" d="${this.figure.comet.outline(row.progress * track.markEnd)}"/>
        </g>
      </svg>
      <p class="scope__name label">${row.name}</p>
      <p class="scope__example">${row.example}</p>
    </li>`;
  }
}
