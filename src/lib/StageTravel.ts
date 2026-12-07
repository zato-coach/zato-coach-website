/** What the layout says of a stage that stays in view. All lengths are in pixels. */
export interface StageLayout {
  /** The height of the travel element: the stage, the travel distance and the rest. */
  travelHeight: number;
  stageHeight: number;
  /** Where the stage stays: its distance from the top edge of the window. */
  pinnedAt: number;
  /** The rest in window heights: `--rest` of the styles. */
  restHeights: number;
  /** The share of the travel distance at which the stage rests: `data-rests` of the stage, or 1. */
  restsAt: number;
}

/**
 * The scroll of a stage that stays in view. The page scrolls the travel
 * distance, and the graphic of the stage goes through its states. At one share
 * of that distance the stage rests: the page scrolls the rest, and the graphic
 * stays as it is. All lengths are in pixels.
 */
export class StageTravel {
  /** The travel distance, without the rest. */
  readonly distance: number;
  readonly rest: number;
  /** The share of the travel distance at which the stage rests. 1 is its end. */
  readonly restsAt: number;

  constructor(distance: number, rest: number, restsAt: number) {
    this.distance = distance;
    this.rest = rest;
    this.restsAt = restsAt;
  }

  /** The window of the styles is as high as the stage and the header above it. */
  static laidOut(layout: StageLayout): StageTravel {
    const rest = layout.restHeights * (layout.stageHeight + layout.pinnedAt);
    return new StageTravel(layout.travelHeight - layout.stageHeight - rest, rest, layout.restsAt);
  }

  /**
   * The share of the travel distance after a scroll of `scrolled` from where
   * the stage stops. Below 0 the stage is on its way in. Above 1 it has moved on.
   */
  shareAt(scrolled: number): number {
    if (scrolled <= this.restsAt * this.distance) return scrolled / this.distance;
    return Math.max(this.restsAt, (scrolled - this.rest) / this.distance);
  }

  /** How far the page scrolls from where the stage stops to a share of the travel distance. At the share of the rest it is the start of the rest. */
  scrolledAt(share: number): number {
    return share * this.distance + (share > this.restsAt ? this.rest : 0);
  }
}
