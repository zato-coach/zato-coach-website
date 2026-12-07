import type { Point } from './BrandMark.ts';
import { LapTrack } from './LapTrack.ts';

/**
 * The comet of the mark at any point of its lap. The tail tip stays where the
 * lap started, the head keeps its size, and the taper stretches over the
 * distance run. At `track.markEnd` the outline is the mark.
 */
export class Comet {
  private static readonly stepsPerLap = 132;
  private static readonly minSteps = 6;
  private static readonly shortTail = 4;
  private static readonly atRest = 1e-4;

  readonly track: LapTrack;

  constructor(track: LapTrack) {
    this.track = track;
  }

  /**
   * Outline as SVG path data, in the unrotated track frame. With the head at
   * the end of the mark and the tail at the start line it is the path of the logo.
   */
  outline(head: number, tail = 0): string {
    if (tail === 0 && Math.abs(head - this.track.markEnd) < Comet.atRest) return this.track.markPath;
    const { outer, inner } = this.edges(head, tail);
    const radius = LapTrack.round(this.track.headRadius);
    const cap = inner[inner.length - 1];
    const back = [...inner].reverse().slice(1);
    const body = `M${Comet.join(outer)}A${radius} ${radius} 0 0 1 ${Comet.pair(cap)}L${Comet.join(back)}Z`;
    const tailLength = (head - tail) * this.track.length;
    return tailLength < Comet.shortTail * this.track.headRadius ? body + this.headDisc(head) : body;
  }

  /** The head as a full disc. A short tail does not cover the back of the head. */
  private headDisc(head: number): string {
    const centre = this.track.pointAt(head);
    const radius = LapTrack.round(this.track.headRadius);
    const left = Comet.pair({ x: centre.x - this.track.headRadius, y: centre.y });
    const right = Comet.pair({ x: centre.x + this.track.headRadius, y: centre.y });
    return `M${left}A${radius} ${radius} 0 1 1 ${right}A${radius} ${radius} 0 1 1 ${left}Z`;
  }

  /** Points on both edges from tail to head. */
  edges(head: number, tail = 0): { outer: Point[]; inner: Point[] } {
    const span = Math.max(head - tail, 0);
    const steps = Math.max(Comet.minSteps, Math.ceil(span * Comet.stepsPerLap));
    const outer: Point[] = [];
    const inner: Point[] = [];
    for (let step = 0; step <= steps; step++) {
      const along = step / steps;
      const centre = this.track.pointAt(tail + span * along);
      const halfWidth = this.track.halfWidthAt(along);
      outer.push({ x: centre.x + centre.nx * halfWidth, y: centre.y + centre.ny * halfWidth });
      inner.push({ x: centre.x - centre.nx * halfWidth, y: centre.y - centre.ny * halfWidth });
    }
    return { outer, inner };
  }

  private static join(points: Point[]): string {
    return points.map(Comet.pair).join('L');
  }

  private static pair(point: Point): string {
    return `${LapTrack.round(point.x)} ${LapTrack.round(point.y)}`;
  }
}
