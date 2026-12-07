/**
 * Where the next section of a way of the mark is. 0: its top is at the bottom
 * edge of the window. 1: its stage is in place. Below 0 the section is still
 * under the window. Above 1 the page has scrolled on and the stage has stayed.
 */
export class WayPosition {
  /** How far before and after a way the mark can be held, as a share of the way. */
  static readonly reach = 0.5;
  /** The position of a way that is closed. */
  static readonly closed = new WayPosition(Number.NaN);

  private readonly value: number;

  constructor(value: number) {
    this.value = value;
  }

  /** The mark is on the way. */
  get open(): boolean {
    return this.value > 0 && this.value < 1;
  }

  /** The mark is not on the way, and the way is within reach. */
  get near(): boolean {
    return !this.open && this.value > -WayPosition.reach && this.value < 1 + WayPosition.reach;
  }

  /** The mark has left the place of the first figure: it is on the way or at its end. */
  get started(): boolean {
    return this.value > 0;
  }

  /** The mark is at the end of the way: the figure of the next section shows. Before that the first figure shows. */
  get arrived(): boolean {
    return this.value >= 1;
  }

  /** The share of the way that the mark has gone. */
  get share(): number {
    return Math.min(Math.max(this.value, 0), 1);
  }

  /**
   * The way that holds the mark, as an index, or -1. It is the open way. When
   * no way is open, it is a way within reach whose figure rests in the
   * window: `rests` says that for the figure that shows.
   */
  static holder(positions: WayPosition[], rests: (way: number, arrived: boolean) => boolean): number {
    const open = positions.findIndex((position) => position.open);
    return open >= 0 ? open : positions.findIndex((position, way) => position.near && rests(way, position.arrived));
  }
}
