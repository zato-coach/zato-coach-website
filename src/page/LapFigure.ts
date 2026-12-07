import { html, raw, type Html } from '../build/Html.ts';
import { BrandMark, type Point } from '../lib/BrandMark.ts';
import { Comet } from '../lib/Comet.ts';
import { LapTrack } from '../lib/LapTrack.ts';

export interface Station {
  id: string;
  name: string;
  note: string;
  at: number;
}

/** The track, its stations and the comet as one SVG, with HTML labels on top. */
export class LapFigure {
  static readonly margin = 9;
  static readonly laneHalf = 5.4;
  static readonly labelOffset = 4.6;
  /** The side of the figure, in units of the box of the mark: the box with a margin around it. */
  static readonly side = BrandMark.boxSize + 2 * LapFigure.margin;
  /** The middle of the infield, in the box of the mark. */
  static readonly infield: Point = BrandMark.toBox({ x: BrandMark.boxSize / 2, y: BrandMark.boxSize / 2 });

  readonly track = new LapTrack(BrandMark.fullCut);
  readonly comet = new Comet(this.track);
  private readonly stations: Station[];

  constructor(stations: Station[]) {
    this.stations = stations;
  }

  get viewBox(): string {
    return `${-LapFigure.margin} ${-LapFigure.margin} ${LapFigure.side} ${LapFigure.side}`;
  }

  /**
   * The SVG. `inFrame` is drawn in the track frame, `onTop` in the box of the
   * mark. The script moves its comet. With an empty `alt` the SVG is
   * decoration: a part of a figure that has its own description.
   */
  svg(alt: string, inFrame: Html = raw(''), onTop: Html = raw('')): Html {
    return this.frame(alt, html`${inFrame}<path class="lap__comet" data-comet d="${BrandMark.fullCut}"/>`, onTop);
  }

  /** The SVG before a lap: the comet is at the start line and has no tail. A still picture. */
  svgAtStart(alt: string): Html {
    return this.frame(alt, html`<path class="lap__comet" d="${this.comet.outline(0)}"/>`);
  }

  /**
   * The SVG with its labels on top, in one box. The script moves this box when
   * the figure of the first screen carries over into the loop section.
   * `more` is HTML that goes on top of the SVG as well.
   */
  body(svg: Html, labels: Html, more: Html = raw('')): Html {
    return html`<div class="lap__body" data-lap-body>${svg}${labels}${more}</div>`;
  }

  /**
   * The station names as HTML on top of the SVG. `withNotes` adds the note of
   * each station. `more` adds content to the label of a station, by station id.
   * The label of the SVG says the same, so assistive technology skips the labels.
   */
  labels(withNotes = false, more: Record<string, Html> = {}): Html {
    return html`${this.stations.map((station) => {
      const anchor = this.anchor(station.at, LapFigure.laneHalf + LapFigure.labelOffset);
      const note = withNotes ? html`<span class="lap__label-note">${station.note}</span>` : '';
      return html`<span class="lap__label label" data-station="${station.id}" aria-hidden="true" style="${anchor.style}">${station.name}${note}${more[station.id] ?? ''}</span>`;
    })}`;
  }

  /**
   * CSS for an HTML label at a lap fraction, pushed `offset` units to the
   * outside: the place of its point, and with `--tx` and `--ty` the side of
   * the label that is at the point.
   */
  anchor(at: number, offset: number): { style: string } {
    const p = this.track.pointAt(at);
    const box = BrandMark.toBox({ x: p.x + p.nx * offset, y: p.y + p.ny * offset });
    const origin = BrandMark.toBox(p);
    const side = (delta: number) => (delta > 0.3 * offset ? '0%' : delta < -0.3 * offset ? '-100%' : '-50%');
    return {
      style: `${this.at(box)};--tx:${side(box.x - origin.x)};--ty:${side(box.y - origin.y)}`,
    };
  }

  /** CSS for the place of a point of the mark box in the figure. */
  at(point: Point): string {
    const place = this.percent(point);
    return `left:${place.x}%;top:${place.y}%`;
  }

  /** A point of the mark box as a percentage of the figure. */
  percent(point: Point): Point {
    const scale = (value: number) => Math.round(((value + LapFigure.margin) / LapFigure.side) * 10000) / 100;
    return { x: scale(point.x), y: scale(point.y) };
  }

  /** A width and a height in units of the mark box as percentages of the side of the figure. */
  percentOfSide(width: number, height: number): Point {
    const share = (value: number) => Math.round((value / LapFigure.side) * 10000) / 100;
    return { x: share(width), y: share(height) };
  }

  /** A line across the track at a lap fraction, in the track frame. */
  crossLine(at: number, from: number, to: number): { x1: number; y1: number; x2: number; y2: number } {
    const p = this.track.pointAt(at);
    return {
      x1: LapTrack.round(p.x + p.nx * from),
      y1: LapTrack.round(p.y + p.ny * from),
      x2: LapTrack.round(p.x + p.nx * to),
      y2: LapTrack.round(p.y + p.ny * to),
    };
  }

  private frame(alt: string, inFrame: Html, onTop: Html = raw('')): Html {
    const described = alt === '' ? html`aria-hidden="true"` : html`role="img" aria-label="${alt}"`;
    return html`<svg class="lap__svg" viewBox="${this.viewBox}" ${described}>
      <g transform="${BrandMark.frameTransform}">
        <path class="lap__lane" d="${this.track.lanePath(LapFigure.laneHalf)}"/>
        <path class="lap__lane" d="${this.track.lanePath(-LapFigure.laneHalf)}"/>
        ${this.stations.map((station) => this.stationTick(station))}
        ${inFrame}
      </g>
      ${onTop}
    </svg>`;
  }

  private stationTick(station: Station): Html {
    const line = this.crossLine(station.at, -LapFigure.laneHalf, LapFigure.laneHalf + 2);
    return html`<line class="lap__tick" data-station="${station.id}" x1="${line.x1}" y1="${line.y1}" x2="${line.x2}" y2="${line.y2}"/>`;
  }
}
