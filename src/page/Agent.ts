import { Copy } from '../build/Copy.ts';
import { html, type Html } from '../build/Html.ts';
import type { Point } from '../lib/BrandMark.ts';
import { LapTrack } from '../lib/LapTrack.ts';
import { AgentHead } from './AgentHead.ts';
import { Data, type DataCopy } from './Data.ts';
import { LapFigure } from './LapFigure.ts';
import { Parts, type StateRange } from './Parts.ts';
import { Section, type HeadCopy, type SectionCopy } from './Section.ts';

export interface AgentCopy extends SectionCopy, HeadCopy {
  figure: {
    alt: string;
    you: string;
    inbox: { label: string; files: string[] };
    workspace: { label: string; note: string };
  };
}

type State = 'platforms' | 'talk' | 'workspace' | 'inbox' | 'leave';

/**
 * The section "The agent": the coach as a robot head, and its setup around it.
 * Dashed lines lead to your platforms, a speech bubble goes to you, and the
 * workspace is below, for the two of you. The inbox is a tray on the line from
 * you to the workspace: the files that you drop into it go on into the
 * workspace. The head is the one that stands in the mark of the first screen:
 * the lap of the mark is in this figure too, hidden while the head is grown.
 * The script carries the mark in from the first screen and on into the loop
 * section.
 */
export class Agent extends Section<AgentCopy> {
  /** The shares of the travel distance between which each state draws. In the last one the setup leaves and the mark comes back: the stage rests before it. */
  private static readonly states: Record<State, StateRange> = {
    platforms: { name: 'platforms', from: 0.03, to: 0.2 },
    talk: { name: 'talk', from: 0.24, to: 0.37 },
    workspace: { name: 'workspace', from: 0.41, to: 0.54 },
    inbox: { name: 'inbox', from: 0.58, to: 0.78 },
    leave: { name: 'leave', from: 0.83, to: 0.98 },
  };
  /** Where each platform stands, in the box of the mark: the middle of its lower edge. A far row and a near row, so that no line crosses a name. */
  private static readonly platformSlots: Point[] = [
    { x: 5.25, y: -1.7 },
    { x: 33.1, y: -1.7 },
    { x: 60.95, y: -1.7 },
    { x: 22.3, y: 7 },
    { x: 43.9, y: 7 },
  ];
  /** The middle of "You", left of the head. */
  private static readonly you: Point = { x: -1.6, y: 34.8 };
  private static readonly bubble = { left: 8.6, top: 24.2, width: 11, height: 7.2, radius: 2.2 };
  /** The line from you comes in at `middle`. `files` are the files that did not come through the inbox. */
  private static readonly workspace = { left: 20.6, top: 52, width: 37, middle: 62, files: 3 };
  /** The heights of the files that you drop, on the line from you down to the inbox. */
  private static readonly drops = [41.8, 48, 54.2];
  /** A longer name meets the head or the workspace in a narrow window. */
  private static readonly dropLetters = 17;

  private readonly figure: LapFigure;
  /** The platforms of the figure. The last entry ends the list: the list is open. */
  private readonly platforms: string[];

  constructor(words: Copy, figure: LapFigure) {
    super('agent', words);
    this.figure = figure;
    const { names, more } = words.load<DataCopy>('data').platforms;
    this.platforms = [...names, more];
    words.within('data', () => this.requirePlaces());
  }

  /** Stops when the list has more platforms than the figure has places for them. */
  private requirePlaces(): void {
    if (this.platforms.length > Agent.platformSlots.length) throw new Error('The figure of the agent has no place for so many platforms.');
  }

  render(): Html {
    const copy = this.copy;
    const files = copy.figure.inbox.files;
    Agent.checkInbox(files);
    const alt = Copy.fill(Copy.described(copy.figure.alt), { platforms: Data.platformList(this.words), files: files.join(', ') });
    return html`<section class="agent" id="${this.id}" data-tone="mist" data-scroll-stage>
      <div data-travel>
        <div class="agent__stage" data-stage data-rests="${Agent.states.leave.from}">
          ${this.head(copy, '', true)}
          <figure class="agent__figure" data-figure>
            <p class="visually-hidden">${alt}</p>
            <div class="lap" data-lap aria-hidden="true">
              ${this.figure.body(this.figure.svg(''), this.figure.labels(), html`${this.setup()}${AgentHead.render(this.figure, Parts.state(Agent.states.leave))}`)}
            </div>
          </figure>
        </div>
      </div>
    </section>`;
  }

  /** What stands around the head: the platforms, you, the inbox and the workspace, and the lines to them. */
  private setup(): Html {
    return html`<div class="agent__setup">
      <svg class="agent__links" viewBox="${this.figure.viewBox}">
        ${this.platformLinks()}
        ${this.talk()}
        ${this.workspaceLinks()}
      </svg>
      ${this.platformNames()}
      <p class="agent__you label" style="${this.figure.at(Agent.you)}" ${Parts.state(Agent.states.talk)}>${this.copy.figure.you}</p>
      ${this.inbox()}
      ${this.workspace()}
    </div>`;
  }

  /** One dashed line from the antenna to each platform: the coach fetches on demand. */
  private platformLinks(): Html {
    const from = Agent.headPoint(AgentHead.antenna);
    return html`${this.platforms.map((_, index) => {
      const to = Agent.platformSlots[index];
      return html`<line class="agent__link agent__link--platform" style="--i:${index}" x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}"/>`;
    })}`;
  }

  private platformNames(): Html {
    return html`<ul class="agent__platforms" ${Parts.state(Agent.states.platforms)}>
      ${this.platforms.map((name, index) => {
        const open = index === this.platforms.length - 1 ? ' agent__platform--more' : '';
        return html`<li class="agent__platform${open}" style="${this.figure.at(Agent.platformSlots[index])};--i:${index}">${name}</li>`;
      })}
    </ul>`;
  }

  /** The line between you and the coach, and what the coach says: a speech bubble with its tail at the head. */
  private talk(): Html {
    const { left, top, width, height, radius } = Agent.bubble;
    const ear = Agent.headPoint({ x: AgentHead.ears.left, y: AgentHead.ears.y });
    const bottom = top + height;
    const right = left + width;
    const tail = `M${right - 3.2} ${bottom}L${LapTrack.round(ear.x - 2.2)} ${LapTrack.round(ear.y - 1.4)}L${right} ${bottom - 2.2}`;
    const dots = [0.27, 0.5, 0.73].map((share) => html`<circle class="agent__dot" cx="${LapTrack.round(left + width * share)}" cy="${top + height / 2}" r="0.62"/>`);
    return html`<line class="agent__link agent__link--you agent__link--talk" pathLength="1" x1="${Agent.you.x}" y1="${Agent.you.y}" x2="${ear.x}" y2="${ear.y}"/>
      <g class="agent__bubble">
        <rect x="${left}" y="${top}" width="${width}" height="${height}" rx="${radius}"/>
        <path d="${tail}"/>
        ${dots}
      </g>`;
  }

  /** The coach keeps the workspace, and you have it too: one line from the head, one from you. */
  private workspaceLinks(): Html {
    const { left, top, middle } = Agent.workspace;
    const chin = Agent.headPoint({ x: AgentHead.box.width / 2, y: AgentHead.box.height - 3.2 });
    const turn = 2.5;
    const fromYou = `M${Agent.you.x} ${Agent.you.y}V${middle - turn}a${turn} ${turn} 0 0 0 ${turn} ${turn}H${left}`;
    return html`<line class="agent__link agent__link--keeps" pathLength="1" x1="${chin.x}" y1="${chin.y}" x2="${chin.x}" y2="${top}"/>
      <path class="agent__link agent__link--you agent__link--shares" pathLength="1" d="${fromYou}"/>`;
  }

  /**
   * The inbox: a tray where the line from you turns to the workspace. Above
   * it, on the line, are examples of the files that you drop. One file for
   * each of them goes from the tray into the workspace: it comes out from
   * behind the tray and goes in behind the workspace.
   */
  private inbox(): Html {
    const copy = this.copy.figure.inbox;
    const tray: Point = { x: Agent.you.x, y: Agent.workspace.middle };
    const from = this.figure.percent(tray);
    const to = this.figure.percent({ x: Agent.workspace.left, y: tray.y });
    return html`${copy.files.map((_, index) => html`<span class="agent__file agent__file--moves" style="--i:${index};--from:${from.x}%;--to:${to.x}%;top:${from.y}%"></span>`)}
      <ul class="agent__drops">
        ${copy.files.map((name, index) => html`<li class="agent__drop" style="top:${this.figure.percent({ x: 0, y: Agent.drops[index] }).y}%;--i:${index}">${name}</li>`)}
      </ul>
      <p class="agent__tray label" style="${this.figure.at(tray)}" ${Parts.state(Agent.states.inbox)}>${copy.label}</p>`;
  }

  /** The workspace with its files. The last ones came through the inbox: one for each example. */
  private workspace(): Html {
    const copy = this.copy.figure.workspace;
    const { left, top, width } = Agent.workspace;
    const files = Array.from({ length: Agent.workspace.files }, () => html`<span class="agent__file"></span>`);
    const filed = this.copy.figure.inbox.files.map((_, index) => html`<span class="agent__file agent__file--filed" style="--i:${index}"></span>`);
    return html`<div class="agent__workspace" style="${this.figure.at({ x: left, y: top })};width:${this.figure.percentOfSide(width, 0).x}%" ${Parts.state(Agent.states.workspace)}>
      <p class="agent__label label">${copy.label}</p>
      <p class="agent__files">${files}${filed}</p>
      <p class="agent__note">${copy.note}</p>
    </div>`;
  }

  private static checkInbox(files: string[]): void {
    if (files.length > Agent.drops.length) throw new Error('The figure of the agent has no place for so many files above the inbox.');
    const long = files.find((name) => name.length > Agent.dropLetters);
    if (long !== undefined) throw new Error(`The figure of the agent has no room for "${long}" above the inbox: ${Agent.dropLetters} letters at most.`);
  }

  /** A point of the drawing of the grown head, in the box of the mark. */
  private static headPoint(point: Point): Point {
    const centre = LapFigure.infield;
    const scale = AgentHead.widthIn(AgentHead.sizes.large) / AgentHead.box.width;
    return {
      x: LapTrack.round(centre.x + (point.x - AgentHead.box.width / 2) * scale),
      y: LapTrack.round(centre.y + (point.y - AgentHead.box.height / 2) * scale),
    };
  }
}
