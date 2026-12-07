import type { AutoMotion } from './AutoMotion.ts';
import type { Calm } from './Calm.ts';
import { ScrollStage } from './ScrollStage.ts';

interface State {
  element: HTMLElement | SVGElement;
  name: string;
  from: number;
  to: number;
}

type Mode = 'pinned' | 'passage' | 'rest';

/**
 * A graphic that the scroll position takes through its states. Each state is
 * an element with a name and a range. The script gives it `--p`, its progress
 * from 0 to 1, and marks it `data-on` once it has started. The stage gets the
 * same progress as `--state-<name>`. The styles draw from that.
 *
 * Pinned: the stage stays in view while the page scrolls its travel distance,
 * and the ranges are shares of that distance. A stage pins when its styles
 * give it a travel distance (`--travel`) and it fits the window.
 *
 * Passage: the stage scrolls by like the rest of the page. With a figure
 * (`data-figure`) the ranges are shares of the way of the figure up the
 * window: the way of its middle, or of a point near its top when the figure
 * is tall. Without a figure each state starts when it comes up into the window.
 */
export class StateStage extends ScrollStage {
  /** Passage: where in the window a state or figure starts, and where it is complete, as shares of the window height. */
  private static readonly stateWay = { from: 0.86, to: 0.58 };
  private static readonly figureWay = { from: 0.92, to: 0.42 };
  /** The point of a figure that goes this way is at most this share of the window height below its top. */
  private static readonly figureReach = 0.2;

  private readonly figure: HTMLElement | null;
  private readonly states: State[];
  private mode: Mode = 'rest';

  constructor(section: HTMLElement, travel: HTMLElement, stage: HTMLElement) {
    super(section, travel, stage);
    this.figure = section.querySelector<HTMLElement>('[data-figure]');
    this.states = Array.from(section.querySelectorAll<HTMLElement | SVGElement>('[data-state]')).map((element) => ({
      element,
      name: element.dataset.state ?? '',
      from: Number(element.dataset.from),
      to: Number(element.dataset.to),
    }));
  }

  static startAll(root: ParentNode, calm: Calm, motion: AutoMotion): void {
    for (const section of root.querySelectorAll<HTMLElement>('[data-scroll-stage]')) {
      const travel = section.querySelector<HTMLElement>('[data-travel]');
      const stage = section.querySelector<HTMLElement>('[data-stage]');
      if (travel && stage) new StateStage(section, travel, stage).start(calm, motion);
    }
  }

  protected get live(): boolean {
    return this.mode !== 'rest';
  }

  protected decide(wanted: boolean): void {
    if (!wanted) return this.rest();
    this.mode = this.hasTravel() && this.fitsPinned() ? 'pinned' : 'passage';
    this.section.dataset.live = this.mode;
    this.draw();
  }

  protected draw(): void {
    const progress = this.mode === 'pinned' ? this.byShare(this.pinnedShare()) : this.inPassage();
    this.states.forEach((state, index) => {
      const p = progress[index];
      state.element.style.setProperty('--p', p.toFixed(3));
      this.stage.style.setProperty(`--state-${state.name}`, p.toFixed(3));
      state.element.toggleAttribute('data-on', p > 0);
    });
  }

  private hasTravel(): boolean {
    return getComputedStyle(this.section).getPropertyValue('--travel').trim() !== '';
  }

  private byShare(share: number): number[] {
    return this.states.map((state) => StateStage.clamp((share - state.from) / (state.to - state.from)));
  }

  private inPassage(): number[] {
    const height = window.innerHeight;
    if (this.figure) {
      const box = this.figure.getBoundingClientRect();
      const first = Math.min(...this.states.map((state) => state.from));
      const reach = Math.min(box.height / 2, height * StateStage.figureReach);
      const way = StateStage.share(box.top + reach, height, StateStage.figureWay);
      return this.byShare(first + way * (1 - first));
    }
    return this.states.map((state) => StateStage.share(StateStage.restingTop(state.element), height, StateStage.stateWay));
  }

  /** The top of an element in the window, without the shift that its styles give it for its progress. */
  private static restingTop(element: Element): number {
    return element.getBoundingClientRect().top - new DOMMatrixReadOnly(getComputedStyle(element).transform).m42;
  }

  /** How far a point has come up the window between the two ends of a way. */
  private static share(top: number, height: number, way: { from: number; to: number }): number {
    return StateStage.clamp((way.from * height - top) / ((way.from - way.to) * height));
  }

  private rest(): void {
    this.mode = 'rest';
    delete this.section.dataset.live;
    for (const state of this.states) {
      this.stage.style.removeProperty(`--state-${state.name}`);
      state.element.style.removeProperty('--p');
      state.element.removeAttribute('data-on');
    }
  }
}
