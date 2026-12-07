import { Copy } from '../build/Copy.ts';
import { DemoSnapshot, type DemoData, type DemoFile, type DemoReview } from '../build/DemoSnapshot.ts';
import { html, type Html } from '../build/Html.ts';
import { BrandMark, type Point } from '../lib/BrandMark.ts';
import { LapTrack } from '../lib/LapTrack.ts';
import { AgentHead } from './AgentHead.ts';
import { LapFigure, type Station } from './LapFigure.ts';
import { Ride } from './Ride.ts';

interface RowCopy {
  name: string;
  unit: string;
}

interface ReadoutRow extends RowCopy {
  from: number;
  to: number;
}

export interface StageCopy {
  alt: string;
  lap_label: string;
  readout_change: string;
  readout: { power: RowCopy; heart_rate: RowCopy };
  next_start: string;
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * The figure on the stage of the loop section. Outside the track: one ride,
 * minute by minute, from plan to review. Inside the track: what the review
 * finds, and then the pin that keeps it, as the file it is. As built it
 * shows the end of the lap. The ride and its numbers are the ones of the
 * review in the demo snapshot. The agent arrives with the mark from the
 * section above and goes: it shows only on that way.
 */
export class LoopFigure {
  private static readonly rideSpan = { from: 0.035, to: 0.465 };
  private static readonly minuteTick = { from: 1.5, easy: 2.7, hard: 4.4 };
  private static readonly tagOffset = 6.1;
  /** The drawing of the finding, in the middle of the infield. */
  private static readonly finding = { width: 9, height: 11.6, padX: 1.9, padY: 2.4 };
  /** The pin, upright in the middle of the infield. Its corners stay inside the track. */
  private static readonly card = { width: 21.5, height: 12.5 };

  private readonly copy: StageCopy;
  private readonly figure: LapFigure;
  private readonly stations: Station[];
  private readonly review: DemoReview;
  private readonly ride: Ride;
  private readonly pinFile: DemoFile;

  constructor(copy: StageCopy, figure: LapFigure, stations: Station[], demo: DemoData) {
    this.copy = copy;
    this.figure = figure;
    this.stations = stations;
    this.review = demo.review;
    this.ride = new Ride(demo.review);
    this.pinFile = DemoSnapshot.file(demo, DemoSnapshot.reviewPin);
  }

  render(): Html {
    const copy = this.copy;
    const start = this.figure.anchor(0, LapFigure.laneHalf + LapFigure.labelOffset);
    const svg = this.figure.svg(this.alt(), html`${this.minuteTicks()}${this.handover()}${this.nextStart()}`, this.pin());
    const more = html`${AgentHead.render(this.figure)}${this.intervalTags()}${this.pinCard()}
      <p class="lap__counter label" aria-hidden="true" style="${start.style}">
        ${copy.lap_label} <span data-lap-number>2</span><span class="lap__next-start">${Copy.fill(copy.next_start, { watts: this.review.nextStart })}</span>
      </p>`;
    return html`<figure class="lap lap--stage" data-lap>
      ${this.figure.body(svg, this.figure.labels(true, { review: this.readout() }), more)}
    </figure>`;
  }

  /** One tick per minute of the ride, outside the track. The minutes of an interval are longer. */
  private minuteTicks(): Html {
    const tick = LoopFigure.minuteTick;
    const marks = Array.from({ length: this.ride.minutes }, (_, minute) => {
      const at = this.minuteAt(minute + 0.5);
      const hard = this.ride.isHardMinute(minute);
      const line = this.figure.crossLine(at, LapFigure.laneHalf + tick.from, LapFigure.laneHalf + (hard ? tick.hard : tick.easy));
      return html`<line class="lap__minute${hard ? ' lap__minute--hard' : ''}" data-at="${at.toFixed(4)}" x1="${line.x1}" y1="${line.y1}" x2="${line.x2}" y2="${line.y2}"/>`;
    });
    return html`<g class="lap__ride">${marks}</g>`;
  }

  private intervalTags(): Html {
    return html`${this.ride.intervals.map((interval, index) => {
      const anchor = this.figure.anchor(this.minuteAt((interval.from + interval.to) / 2), LapFigure.laneHalf + LoopFigure.tagOffset);
      return html`<span class="lap__tag" aria-hidden="true" style="${anchor.style}">${index + 1}</span>`;
    })}`;
  }

  /** The lap fraction of a minute of the ride. The ride runs from plan to review. */
  private minuteAt(minute: number): number {
    const span = LoopFigure.rideSpan;
    return span.from + ((span.to - span.from) * minute) / this.ride.minutes;
  }

  /** The piece of the lap that the mark leaves open: from learn to the next plan. */
  private handover(): Html {
    const from = this.figure.track.pointAt(this.figure.track.markEnd);
    const to = this.figure.track.pointAt(1);
    return html`<line class="lap__handover" pathLength="1" x1="${LapTrack.round(from.x)}" y1="${LapTrack.round(from.y)}" x2="${LapTrack.round(to.x)}" y2="${LapTrack.round(to.y)}"/>`;
  }

  private nextStart(): Html {
    const start = this.figure.track.pointAt(0);
    return html`<circle class="lap__next" cx="${LapTrack.round(start.x)}" cy="${LapTrack.round(start.y)}" r="${LapTrack.round(this.figure.track.headRadius - 0.5)}"/>`;
  }

  /**
   * What happens in the infield. The review draws its finding there. Then one
   * line runs from the review station to the pin: the review writes it. One
   * runs from the pin to the start line: the next plan reads it.
   */
  private pin(): Html {
    const card = this.centred(LoopFigure.card);
    const review = this.stations.find((station) => station.id === 'review')?.at ?? 0.5;
    const from = this.infieldEdge(review);
    const to = this.infieldEdge(0);
    return html`<g class="lap__infield">
      ${this.finding(this.centred(LoopFigure.finding))}
      <line class="lap__flow lap__flow--write" pathLength="1" x1="${from.x}" y1="${from.y}" x2="${card.left}" y2="${LapTrack.round(card.top + card.height - 2)}"/>
      <line class="lap__flow lap__flow--read" pathLength="1" x1="${LapTrack.round(card.left + card.width)}" y1="${LapTrack.round(card.top + 2)}" x2="${to.x}" y2="${to.y}"/>
    </g>`;
  }

  /** The pin as a file: where it is, in mono, and its title. */
  private pinCard(): Html {
    const card = this.centred(LoopFigure.card);
    const size = this.figure.percentOfSide(card.width, card.height);
    const [folder, category] = this.pinFile.path.split('/');
    const style = `${this.figure.at({ x: card.left, y: card.top })};width:${size.x}%;height:${size.y}%`;
    return html`<span class="lap__pin" aria-hidden="true" style="${style}">
      <span class="lap__pin-path"><span>${folder}/</span>${category}/</span>
      <span class="lap__pin-title">${this.pinFile.title}</span>
    </span>`;
  }

  /**
   * The rows of the readout as lines from one point. Each line ends higher or
   * lower by the change of its row in percent, so all rows share one scale.
   */
  private finding(sheet: Box): Html {
    const { padX, padY } = LoopFigure.finding;
    const changes = this.rows().map((row) => (row.to / row.from - 1) * 100);
    const high = Math.max(0, ...changes);
    const low = Math.min(0, ...changes);
    const perPercent = (sheet.height - 2 * padY) / (high - low || 1);
    const x0 = LapTrack.round(sheet.left + padX);
    const x1 = LapTrack.round(sheet.left + sheet.width - padX);
    const y0 = LapTrack.round(sheet.top + padY + high * perPercent);
    const lines = changes.map((change, row) => {
      const y1 = LapTrack.round(y0 - change * perPercent);
      return html`<line class="lap__trend" data-row="${row}" pathLength="1" x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"/>
        <circle class="lap__trend-end" data-row="${row}" cx="${x1}" cy="${y1}" r="0.62"/>`;
    });
    return html`<g class="lap__finding">${lines}<circle class="lap__trend-start" cx="${x0}" cy="${y0}" r="0.62"/></g>`;
  }

  /** The numbers of the finding. They hang below the label of the review station. */
  private readout(): Html {
    const rows = this.rows().map((row) => {
      const arrow = row.to < row.from ? 'lap__arrow' : 'lap__arrow lap__arrow--up';
      return html`<span class="lap__readout-row">
        <svg class="${arrow}" viewBox="0 0 8 10"><path d="M4 1v8M1 6l3 3 3-3"/></svg>${this.change(row)}
      </span>`;
    });
    return html`<span class="lap__readout">${rows}</span>`;
  }

  /** The rows of the readout: each number of the first interval of the ride, and of the last. */
  private rows(): ReadoutRow[] {
    const { intervals } = this.review;
    const first = intervals[0];
    const last = intervals[intervals.length - 1];
    const { power, heart_rate } = this.copy.readout;
    return [
      { ...power, from: first.power, to: last.power },
      { ...heart_rate, from: first.heartRate, to: last.heartRate },
    ];
  }

  private change(row: ReadoutRow): string {
    return Copy.fill(this.copy.readout_change, { from: row.from, to: row.to, unit: row.unit });
  }

  /** The description of the figure, with the numbers of the readout. */
  private alt(): string {
    return [Copy.fill(Copy.described(this.copy.alt), this.ride.values), ...this.rows().map((row) => Copy.fill('{name}: {change}.', { name: row.name, change: this.change(row) }))].join(' ');
  }

  /** A box of the given size around the centre of the infield, in the box of the mark. */
  private centred(size: { width: number; height: number }): Box {
    const centre = LapFigure.infield;
    return {
      left: LapTrack.round(centre.x - size.width / 2),
      top: LapTrack.round(centre.y - size.height / 2),
      width: size.width,
      height: size.height,
    };
  }

  /** The point just inside the track at a lap fraction, in the box of the mark. */
  private infieldEdge(at: number): Point {
    const p = this.figure.track.pointAt(at);
    const inset = LapFigure.laneHalf + 0.6;
    const box = BrandMark.toBox({ x: p.x - p.nx * inset, y: p.y - p.ny * inset });
    return { x: LapTrack.round(box.x), y: LapTrack.round(box.y) };
  }
}
