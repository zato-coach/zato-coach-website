import type { Point } from './BrandMark.ts';

export interface TrackPoint extends Point {
  /** Unit vector from the centreline to the outer edge of the track. */
  nx: number;
  ny: number;
}

type Cubic = [Point, Point, Point, Point];

interface Sample extends TrackPoint {
  distance: number;
  halfWidth: number;
}

/**
 * One closed lap, taken from the mark path: the centreline of the comet plus the
 * straight piece that the mark leaves open between its head and its tail.
 * Positions are lap fractions. 0 is the tail tip, `markEnd` is the head of the mark.
 */
export class LapTrack {
  readonly markPath: string;
  readonly length: number;
  readonly markEnd: number;
  readonly headRadius: number;

  private static readonly stepsPerSegment = 24;
  private static readonly lapSteps = 512;
  private static readonly taperSteps = 128;

  private readonly lap: TrackPoint[];
  private readonly taper: number[];

  constructor(markPath: string) {
    this.markPath = markPath;
    const body = LapTrack.sampleBody(markPath);
    const head = body[body.length - 1];
    const tip = body[0];
    const gap = Math.hypot(tip.x - head.x, tip.y - head.y);
    this.length = head.distance + gap;
    this.markEnd = head.distance / this.length;
    this.headRadius = head.halfWidth;
    this.lap = LapTrack.resampleLap(body, this.length);
    this.taper = LapTrack.resampleTaper(body);
  }

  /** Point and outward normal at a lap fraction. Fractions wrap around the lap. */
  pointAt(fraction: number): TrackPoint {
    const position = (fraction - Math.floor(fraction)) * LapTrack.lapSteps;
    const step = Math.floor(position);
    const a = this.lap[step % LapTrack.lapSteps];
    const b = this.lap[(step + 1) % LapTrack.lapSteps];
    return LapTrack.mixPoints(a, b, position - step);
  }

  /** Half width of the mark at `along`, where 0 is the tail tip and 1 is the head. */
  halfWidthAt(along: number): number {
    const position = Math.min(Math.max(along, 0), 1) * LapTrack.taperSteps;
    const index = Math.min(Math.floor(position), LapTrack.taperSteps - 1);
    const mix = position - index;
    return this.taper[index] * (1 - mix) + this.taper[index + 1] * mix;
  }

  /** A closed path along the centreline, moved `offset` units toward the outside. */
  lanePath(offset = 0, steps = 180): string {
    const points: string[] = [];
    for (let i = 0; i < steps; i++) {
      const p = this.pointAt(i / steps);
      points.push(`${LapTrack.round(p.x + p.nx * offset)} ${LapTrack.round(p.y + p.ny * offset)}`);
    }
    return `M${points.join('L')}Z`;
  }

  static round(value: number): number {
    return Math.round(value * 100) / 100;
  }

  private static sampleBody(markPath: string): Sample[] {
    const { centre, half } = LapTrack.parseMark(markPath);
    const samples: Sample[] = [];
    let distance = 0;
    centre.forEach((segment, k) => {
      const first = k === 0 ? 0 : 1;
      for (let step = first; step <= LapTrack.stepsPerSegment; step++) {
        const t = step / LapTrack.stepsPerSegment;
        const point = LapTrack.cubicAt(segment, t);
        const offset = LapTrack.cubicAt(half[k], t);
        const halfWidth = Math.hypot(offset.x, offset.y);
        const previous = samples[samples.length - 1];
        if (previous) distance += Math.hypot(point.x - previous.x, point.y - previous.y);
        samples.push({ ...point, nx: offset.x / halfWidth, ny: offset.y / halfWidth, distance, halfWidth });
      }
    });
    return samples;
  }

  /** Splits the mark outline into centreline cubics and half-width cubics, tail to head. */
  private static parseMark(markPath: string): { centre: Cubic[]; half: Cubic[] } {
    const [outerPart, innerPart] = markPath.split('A');
    const outer = LapTrack.cubics(LapTrack.numbers(outerPart));
    const innerNumbers = LapTrack.numbers(innerPart);
    const inner = LapTrack.cubics(innerNumbers.slice(5));
    if (outer.length !== inner.length) throw new Error('Mark path: outer and inner edge differ in segment count');
    const centre: Cubic[] = [];
    const half: Cubic[] = [];
    outer.forEach((segment, k) => {
      const mirrored = [...inner[inner.length - 1 - k]].reverse() as Cubic;
      centre.push(segment.map((p, i) => ({ x: (p.x + mirrored[i].x) / 2, y: (p.y + mirrored[i].y) / 2 })) as Cubic);
      half.push(segment.map((p, i) => ({ x: (p.x - mirrored[i].x) / 2, y: (p.y - mirrored[i].y) / 2 })) as Cubic);
    });
    return { centre, half };
  }

  private static numbers(text: string): number[] {
    return (text.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  }

  /** Reads "x y" followed by groups of six numbers as a chain of cubic segments. */
  private static cubics(values: number[]): Cubic[] {
    const segments: Cubic[] = [];
    let start: Point = { x: values[0], y: values[1] };
    for (let i = 2; i + 5 < values.length; i += 6) {
      const end = { x: values[i + 4], y: values[i + 5] };
      segments.push([start, { x: values[i], y: values[i + 1] }, { x: values[i + 2], y: values[i + 3] }, end]);
      start = end;
    }
    return segments;
  }

  private static cubicAt(segment: Cubic, t: number): Point {
    const u = 1 - t;
    const weights = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return {
      x: segment.reduce((sum, p, i) => sum + p.x * weights[i], 0),
      y: segment.reduce((sum, p, i) => sum + p.y * weights[i], 0),
    };
  }

  private static resampleLap(body: Sample[], lapLength: number): TrackPoint[] {
    const closed = [...body, { ...body[0], distance: lapLength }];
    const lap: TrackPoint[] = [];
    let index = 0;
    for (let step = 0; step < LapTrack.lapSteps; step++) {
      const distance = (step / LapTrack.lapSteps) * lapLength;
      while (closed[index + 1].distance < distance) index++;
      const a = closed[index];
      const b = closed[index + 1];
      lap.push(LapTrack.mixPoints(a, b, (distance - a.distance) / (b.distance - a.distance)));
    }
    return lap;
  }

  private static resampleTaper(body: Sample[]): number[] {
    const covered = body[body.length - 1].distance;
    const taper: number[] = [];
    let index = 0;
    for (let step = 0; step <= LapTrack.taperSteps; step++) {
      const distance = (step / LapTrack.taperSteps) * covered;
      while (index < body.length - 2 && body[index + 1].distance < distance) index++;
      const a = body[index];
      const b = body[index + 1];
      const mix = (distance - a.distance) / (b.distance - a.distance);
      taper.push(a.halfWidth * (1 - mix) + b.halfWidth * mix);
    }
    return taper;
  }

  private static mixPoints(a: TrackPoint, b: TrackPoint, mix: number): TrackPoint {
    const nx = a.nx * (1 - mix) + b.nx * mix;
    const ny = a.ny * (1 - mix) + b.ny * mix;
    const norm = Math.hypot(nx, ny);
    return { x: a.x * (1 - mix) + b.x * mix, y: a.y * (1 - mix) + b.y * mix, nx: nx / norm, ny: ny / norm };
  }
}
