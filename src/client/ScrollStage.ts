import { StageTravel } from '../lib/StageTravel.ts';
import type { AutoMotion } from './AutoMotion.ts';
import type { Calm } from './Calm.ts';

/**
 * A part of the page that the scroll position draws. It is live only while
 * the page is not calm. At rest it stays as built: complete.
 */
export abstract class ScrollStage {
  protected readonly section: HTMLElement;
  /** The part of the section that is as high as the stage, its travel distance and its rest. */
  protected readonly travel: HTMLElement;
  protected readonly stage: HTMLElement;
  /** The share of the travel distance at which the stage rests (`data-rests`). Without one it rests at the end. */
  private readonly restsAt: number;
  private scheduled = false;

  protected constructor(section: HTMLElement, travel: HTMLElement, stage: HTMLElement) {
    this.section = section;
    this.travel = travel;
    this.stage = stage;
    this.restsAt = Number(stage.dataset.rests ?? 1);
  }

  /** Where a stage stays while it is in view: its distance from the top edge of the window. */
  static pinnedAt(stage: HTMLElement): number {
    return Number.parseFloat(getComputedStyle(stage).top) || 0;
  }

  /**
   * Decides now, and again when the window or the text changes size. A font
   * that loads changes the height of the text. A live stage draws again in
   * the next frame: a stage that decides later can change the height of the
   * page above this one. So can the visitor who pauses the motion or lets it
   * run again: the scopes are then a row, or a wheel.
   */
  start(calm: Calm, motion: AutoMotion): void {
    const decide = () => {
      this.decide(!calm.matches);
      this.schedule();
    };
    calm.onChange(decide);
    motion.onChange(() => this.schedule());
    window.addEventListener('resize', decide);
    document.fonts.addEventListener('loadingdone', decide);
    void document.fonts.ready.then(decide);
    window.addEventListener('scroll', () => this.schedule(), { passive: true });
    decide();
  }

  /** Sets the stage up for motion when `wanted`, for rest when not. */
  protected abstract decide(wanted: boolean): void;

  protected abstract get live(): boolean;

  /** Draws the stage for the scroll position of this frame. */
  protected abstract draw(): void;

  protected schedule(): void {
    if (!this.live || this.scheduled) return;
    this.scheduled = true;
    requestAnimationFrame(() => {
      this.scheduled = false;
      if (this.live) this.draw();
    });
  }

  /**
   * Pins the stage and says whether it fits the window then. The section
   * keeps its height while the stage is measured: the page below it stays in
   * its place.
   */
  protected fitsPinned(): boolean {
    this.section.style.height = `${this.section.getBoundingClientRect().height}px`;
    this.section.dataset.live = 'pinned';
    const fits = this.stage.scrollHeight <= this.stage.clientHeight + 1;
    this.section.style.removeProperty('height');
    return fits;
  }

  /**
   * How far the page has scrolled through the travel distance of the stage
   * while it stays in view: 0 where the stage stops, 1 where its graphic has
   * drawn its last state. Below 0 the stage is on its way in. The share stays
   * while the page scrolls the rest of the stage (`--rest` of the styles).
   */
  protected pinnedShare(): number {
    const box = this.travel.getBoundingClientRect();
    const pinnedAt = ScrollStage.pinnedAt(this.stage);
    const restHeights = Number(getComputedStyle(this.section).getPropertyValue('--rest')) || 0;
    const travel = StageTravel.laidOut({ travelHeight: box.height, stageHeight: this.stage.offsetHeight, pinnedAt, restHeights, restsAt: this.restsAt });
    return travel.shareAt(pinnedAt - box.top);
  }

  protected static clamp(value: number): number {
    return Math.min(Math.max(value, 0), 1);
  }
}
