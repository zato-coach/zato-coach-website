/** The place of a figure in the window: a square. */
export class FigurePlace {
  readonly left: number;
  readonly top: number;
  readonly size: number;

  constructor(left: number, top: number, size: number) {
    this.left = left;
    this.top = top;
    this.size = size;
  }

  /** The place at a share of the way to another place. */
  towards(other: FigurePlace, share: number): FigurePlace {
    const mix = (from: number, to: number) => from + (to - from) * share;
    return new FigurePlace(mix(this.left, other.left), mix(this.top, other.top), mix(this.size, other.size));
  }

  /** How far a figure of this place is scaled at another place. */
  zoomTo(place: FigurePlace): string {
    return (place.size / this.size).toFixed(4);
  }

  /**
   * The transform that takes a figure of this place to another place. A figure
   * that stays has none: a browser can draw an element with a transform by
   * other rules, also when the transform changes nothing.
   */
  transformTo(place: FigurePlace): string {
    const x = FigurePlace.hundredths(place.left - this.left);
    const y = FigurePlace.hundredths(place.top - this.top);
    const zoom = this.zoomTo(place);
    const stays = Number(x) === 0 && Number(y) === 0 && Number(zoom) === 1;
    return stays ? 'none' : `translate(${x}px, ${y}px) scale(${zoom})`;
  }

  /** A length in hundredths. A hair below zero is zero. */
  private static hundredths(value: number): string {
    return (Math.round(value * 100) / 100 || 0).toFixed(2);
  }
}
