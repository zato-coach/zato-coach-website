import type { Comet } from '../lib/Comet.ts';
import type { CometPath } from './CometPath.ts';
import { ScrollStage } from './ScrollStage.ts';

interface Range {
  from: number;
  to: number;
}

/** A step of the text. The page says where it starts (`data-from`), where the head of the comet is then (`data-head`), and the station that lights with it (`data-lights`). */
interface Step {
  element: HTMLElement;
  from: number;
  head: number;
  station?: string;
}

/**
 * Runs one lap on the stage of the loop section. The stage stays in view while
 * the page scrolls the travel distance. The share of that distance sets the
 * step that is on and what the figure has drawn. The stage is live only when
 * it fits the window and the page is not calm.
 * Otherwise it stays as built: the end of the lap, with all steps listed.
 */
export class LoopStage extends ScrollStage {
  /** The shares of the travel distance between which each part of the figure draws. */
  private static readonly planDraws: Range = { from: 0.02, to: 0.13 };
  private static readonly findingDraws: Range = { from: 0.46, to: 0.58 };
  private static readonly reviewWrites: Range = { from: 0.6, to: 0.7 };
  private static readonly handover: Range = { from: 0.84, to: 0.92 };
  private static readonly planReads: Range = { from: 0.86, to: 0.96 };
  /** The share of its distance to the scroll position that the comet closes in a 60th of a second. */
  private static readonly easePerSixtieth = 0.22;
  private static readonly sixtieth = 1000 / 60;
  private static readonly arrived = 0.0015;

  private readonly path: CometPath;
  private readonly steps: Step[];
  private readonly stationMarks: (HTMLElement | SVGElement)[];
  private readonly minutes: { element: Element; at: number }[];
  private readonly lapNumber: HTMLElement | null;
  private readonly comet: Comet;
  /** Share of the travel distance and the lap fraction of the head at that share. */
  private readonly run: [number, number][];
  private running = false;
  private shownHead = 0;
  /** When the comet last moved on its way to the scroll position. Undefined while it is there. */
  private easedAt: number | undefined;

  constructor(section: HTMLElement, travel: HTMLElement, stage: HTMLElement, comet: Comet, path: CometPath) {
    super(section, travel, stage);
    this.path = path;
    this.steps = Array.from(stage.querySelectorAll<HTMLElement>('[data-step]'), (element) => ({
      element,
      from: Number(element.dataset.from),
      head: Number(element.dataset.head),
      station: element.dataset.lights,
    }));
    this.stationMarks = Array.from(stage.querySelectorAll<HTMLElement | SVGElement>('[data-station]'));
    this.minutes = Array.from(stage.querySelectorAll('[data-at]')).map((element) => ({
      element,
      at: Number(element.getAttribute('data-at')),
    }));
    this.lapNumber = stage.querySelector<HTMLElement>('[data-lap-number]');
    this.comet = comet;
    this.run = [...this.steps.map((step): [number, number] => [step.from, step.head]), [1, this.steps[this.steps.length - 1].head]];
  }

  static find(root: ParentNode, comet: Comet, path: CometPath | null): LoopStage | null {
    const section = root.querySelector<HTMLElement>('#loop');
    const travel = section?.querySelector<HTMLElement>('[data-travel]');
    const stage = section?.querySelector<HTMLElement>('[data-stage]');
    return section && travel && stage && path ? new LoopStage(section, travel, stage, comet, path) : null;
  }

  /** The share of its distance that the comet closes in a time. It is the same at any frame rate. */
  static closes(milliseconds: number): number {
    return 1 - (1 - LoopStage.easePerSixtieth) ** (milliseconds / LoopStage.sixtieth);
  }

  protected get live(): boolean {
    return this.running;
  }

  /** Goes live when asked and when the stage fits the window. */
  protected decide(wanted: boolean): void {
    this.running = wanted && this.fitsPinned();
    if (this.running) return this.draw();
    delete this.section.dataset.live;
    this.showEndOfLap();
  }

  protected draw(): void {
    const share = LoopStage.clamp(this.pinnedShare());
    const current = this.steps.filter((step) => share >= step.from).at(-1);
    this.steps.forEach((step) => step.element.toggleAttribute('data-on', step === current));
    this.stationMarks.forEach((mark) => mark.toggleAttribute('data-active', mark.dataset.station === current?.station));
    this.setDrawing(share);
    this.runCometTo(this.headAt(share));
  }

  private headAt(share: number): number {
    const next = this.run.findIndex(([at]) => at >= share);
    if (next <= 0) return this.run[0][1];
    const [fromShare, fromHead] = this.run[next - 1];
    const [toShare, toHead] = this.run[next];
    return fromHead + ((toHead - fromHead) * (share - fromShare)) / (toShare - fromShare);
  }

  /**
   * What the stage has drawn at a share of the travel distance: the plan puts
   * the ride on the track, the review draws its finding and writes the pin,
   * the next plan reads the pin across the gap of the mark.
   */
  private setDrawing(share: number): void {
    const part = (range: Range) => LoopStage.clamp((share - range.from) / (range.to - range.from));
    const reached = (at: number) => (share >= at ? 1 : 0);
    const { planDraws, findingDraws, reviewWrites, handover, planReads } = LoopStage;
    const planned = part(planDraws) * this.minutes.length;
    this.minutes.forEach((minute, index) => minute.element.toggleAttribute('data-drawn', index < planned));
    const drawing: Record<string, number> = {
      '--plan': reached(planDraws.to),
      '--finding': reached(findingDraws.from),
      '--trend': part(findingDraws),
      '--trend-end': reached(findingDraws.to),
      '--readout': reached(findingDraws.from),
      '--write': part(reviewWrites),
      '--pin': reached(reviewWrites.to),
      '--handover': part(handover),
      '--ring': reached(handover.to),
      '--read': part(planReads),
      '--next': reached(planReads.to),
    };
    for (const [name, value] of Object.entries(drawing)) this.stage.style.setProperty(name, value.toFixed(3));
    this.showLap(share >= planReads.to ? '2' : '1');
  }

  /** A number that the counter shows already is not written again: a new text is a new layout. */
  private showLap(number: string): void {
    if (this.lapNumber && this.lapNumber.textContent !== number) this.lapNumber.textContent = number;
  }

  /**
   * The comet follows the scroll position with a short ease by time. Its
   * first step is the step of a 60th of a second. The minutes behind its head
   * are ridden.
   */
  private runCometTo(head: number): void {
    const now = performance.now();
    const distance = head - this.shownHead;
    const arrived = Math.abs(distance) < LoopStage.arrived;
    this.shownHead = arrived ? head : this.shownHead + distance * LoopStage.closes(this.easedAt === undefined ? LoopStage.sixtieth : now - this.easedAt);
    this.easedAt = arrived ? undefined : now;
    this.path.draw(this.comet.outline(this.shownHead));
    this.minutes.forEach((minute) => minute.element.toggleAttribute('data-on', this.shownHead >= minute.at));
    if (!arrived) this.schedule();
  }

  private showEndOfLap(): void {
    this.easedAt = undefined;
    this.shownHead = this.comet.track.markEnd;
    this.path.draw(this.comet.outline(this.shownHead));
    this.stage.removeAttribute('style');
    this.stationMarks.forEach((mark) => mark.removeAttribute('data-active'));
    this.showLap('2');
  }
}
