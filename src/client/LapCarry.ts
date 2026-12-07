import type { Comet } from '../lib/Comet.ts';
import type { CometPath } from './CometPath.ts';
import { FigurePlace } from './FigurePlace.ts';
import { ScrollStage } from './ScrollStage.ts';
import { WayPosition } from './WayPosition.ts';

/** The figure of a section: the mark, and what stands in it. */
export interface CarriedFigure {
  /** The section of the figure. While the script holds the figure, the section cuts it at its upper and lower edge. */
  section: HTMLElement;
  /** The stage of the section, when it has one. */
  stage: HTMLElement | null;
  /** The place of the figure in the page. Its styles get the share of the way. */
  lap: HTMLElement;
  /** The box that holds the track, the labels and the comet. While the script holds the figure, the body stays in the window. */
  body: HTMLElement;
  /** The parts of the body that keep their size when the body is scaled: the labels, the tags, the counter. */
  sized: HTMLElement[];
  comet: CometPath;
}

/** Where the place of a figure is now, and where it is when the figure rests. */
interface Places {
  now: FigurePlace;
  home: FigurePlace;
}

/** The comet of both figures at a share of the way. */
type Outline = (share: number) => string;

interface Way {
  from: CarriedFigure;
  to: CarriedFigure;
  outline: Outline;
}

/**
 * Carries the figure of one section over into the stage of the next section.
 * While the next section scrolls into the window, both figures leave their
 * places and lie on top of each other, on the way from the first place to the
 * second. Above the edge of the next section the first figure shows, below it
 * the figure of the stage.
 *
 * The script holds both figures for that: it marks their sections
 * `data-carried`. The styles then keep the body of each figure in the window,
 * and each section cuts its figure at its edge. So the browser keeps the
 * figures in place while the page scrolls, and it moves the cut with the
 * page: a frame that the script misses shows no figure out of place. The
 * body of a figure lies where the figure rests, at its own size. A transform
 * moves and scales it from there: no frame of the way gives a body a new
 * place or a new size.
 *
 * On the way the script draws both figures as well. The first figure gets the
 * share of the way as `--leaving`, the next one as `--arriving`, and the
 * styles draw both figures the same from it. Both comets show one outline.
 *
 * A figure whose stage is in place rests in the window. The script holds it
 * already before the way opens, and still after the way has closed: a figure
 * that is held where it rests is drawn as in its own place. The sections say
 * which of the two it is: `data-carried` is `rest` or `way`. The first section
 * says as well that its mark has left its place: `data-mark-away`. A way is
 * open only while the stages of both sections stay in view. The mark is on
 * one way at a time.
 */
export class LapCarry {
  /** The share of the way on which the mark stays whole before it closes its lap. */
  private static readonly staysWhole = 0.25;
  /** Browsers lay out in 60ths or in 64ths of a pixel. Both are whole numbers of 960ths. */
  private static readonly layoutUnits = 960;
  /** The parts at a point of the track. The styles scale each of them by its own `--zoom`. */
  private static readonly sizedParts = '.lap__label, .lap__tag, .lap__counter';

  private readonly ways: Way[] = [];
  private taken: Way | null = null;
  private scheduled = false;

  static figure(root: ParentNode, selector: string, comet: CometPath | null): CarriedFigure | null {
    const section = root.querySelector<HTMLElement>(selector);
    const stage = section?.querySelector<HTMLElement>('[data-stage]') ?? null;
    const lap = (stage ?? section)?.querySelector<HTMLElement>('[data-lap]');
    const body = lap?.querySelector<HTMLElement>('[data-lap-body]');
    if (!section || !lap || !body || !comet) return null;
    return { section, stage, lap, body, sized: Array.from(body.querySelectorAll<HTMLElement>(LapCarry.sizedParts)), comet };
  }

  /** The mark at rest. `tail` says where its tail is now. */
  static resting(comet: Comet, tail: () => number): Outline {
    return () => comet.outline(comet.track.markEnd, tail());
  }

  /** The mark closes its lap: the head runs across the gap to the start line and the tail follows it. */
  static closing(comet: Comet): Outline {
    return (share) => {
      const closed = LapCarry.ease(Math.max(share - LapCarry.staysWhole, 0) / (1 - LapCarry.staysWhole));
      const markEnd = comet.track.markEnd;
      return comet.outline(markEnd + (1 - markEnd) * closed, closed);
    };
  }

  /** Adds the way from one figure into the stage of the next one. */
  add(from: CarriedFigure | null, to: CarriedFigure | null, outline: Outline): this {
    if (from && to?.stage) this.ways.push({ from, to, outline });
    return this;
  }

  start(): void {
    const schedule = () => this.schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    document.fonts.addEventListener('loadingdone', schedule);
    void document.fonts.ready.then(schedule);
    const stages = new MutationObserver(schedule);
    for (const section of new Set(this.ways.flatMap((way) => [way.from.section, way.to.section]))) {
      stages.observe(section, { attributes: true, attributeFilter: ['data-live'] });
    }
    this.update();
  }

  private schedule(): void {
    if (this.scheduled) return;
    this.scheduled = true;
    requestAnimationFrame(() => {
      this.scheduled = false;
      this.update();
    });
  }

  private update(): void {
    const positions = this.ways.map((way) => LapCarry.position(way));
    const index = WayPosition.holder(positions, (way, arrived) => LapCarry.rests(arrived ? this.ways[way].to : this.ways[way].from));
    const way = index < 0 ? null : this.ways[index];
    if (this.taken && this.taken !== way) LapCarry.letGo(this.taken);
    this.taken = way;
    if (way) LapCarry.carry(way, positions[index]);
  }

  /**
   * Where the next section of a way is. The way is closed while a stage of
   * its two sections does not stay in view. It is closed with the page at its
   * top as well: the next section is below the window then, but the script
   * gets the height of the window in whole pixels, and by that measure the
   * section could be in the window by a part of a pixel.
   */
  private static position(way: Way): WayPosition {
    if (window.scrollY <= 0) return WayPosition.closed;
    if (![way.from, way.to].every((figure) => !figure.stage || figure.section.dataset.live === 'pinned')) return WayPosition.closed;
    const top = way.to.section.getBoundingClientRect().top;
    return new WayPosition((window.innerHeight - top) / (window.innerHeight - ScrollStage.pinnedAt(way.to.stage!)));
  }

  /** A figure rests in the window while its stage is in place: the page scrolls and the stage stays. */
  private static rests(figure: CarriedFigure): boolean {
    return figure.stage !== null && Math.abs(LapCarry.away(figure)) < 0.5;
  }

  /** How far below its place of rest a figure is. It rests with its stage in place, and without a stage with the page at its top. */
  private static away(figure: CarriedFigure): number {
    return figure.stage ? figure.stage.getBoundingClientRect().top - ScrollStage.pinnedAt(figure.stage) : -window.scrollY;
  }

  /**
   * Reads the places of both figures, then holds both at the common place: a
   * frame has one layout at most. On the way it draws them as well. Before
   * and after the way each figure draws itself.
   */
  private static carry(way: Way, position: WayPosition): void {
    const from = LapCarry.places(way.from);
    const to = LapCarry.places(way.to);
    const place = from.now.towards(to.now, position.share);
    LapCarry.mark(way, position);
    LapCarry.hold(way.from, from.home, place);
    LapCarry.hold(way.to, to.home, place);
    if (position.open) LapCarry.draw(way, position.share);
    else LapCarry.undraw(way);
  }

  /** Says on both sections that the script holds their figures: on the way, or at rest. And on the first section that its mark has left its place. */
  private static mark(way: Way, position: WayPosition): void {
    const state = position.open ? 'way' : 'rest';
    for (const { section } of [way.from, way.to]) {
      if (section.dataset.carried !== state) section.dataset.carried = state;
    }
    way.from.section.toggleAttribute('data-mark-away', position.started);
  }

  private static places(figure: CarriedFigure): Places {
    const lap = figure.lap.getBoundingClientRect();
    return { now: new FigurePlace(lap.left, lap.top, lap.width), home: new FigurePlace(lap.left, lap.top - LapCarry.away(figure), lap.width) };
  }

  /**
   * Holds a figure at a place of the window. Its body lies where the figure
   * rests, and a transform moves and scales it to the place. Each part that
   * keeps its size gets the scale as `--zoom`, in its own style: a part that
   * takes the value from the body can keep an old scale in WebKit.
   */
  private static hold(figure: CarriedFigure, home: FigurePlace, place: FigurePlace): void {
    const style = figure.body.style;
    style.left = LapCarry.laidOut(home.left);
    style.top = LapCarry.laidOut(home.top);
    style.width = style.height = LapCarry.laidOut(home.size);
    style.transform = home.transformTo(place);
    const zoom = home.zoomTo(place);
    for (const part of figure.sized) part.style.setProperty('--zoom', zoom);
  }

  /** A length as the layout has it: the browser then puts the body exactly where the figure rests. */
  private static laidOut(value: number): string {
    return `${Math.round(value * LapCarry.layoutUnits) / LapCarry.layoutUnits}px`;
  }

  /** Draws both figures at a share of the way. */
  private static draw(way: Way, share: number): void {
    way.from.lap.style.setProperty('--leaving', share.toFixed(3));
    way.to.lap.style.setProperty('--arriving', share.toFixed(3));
    const outline = way.outline(share);
    way.from.comet.hold(outline);
    way.to.comet.hold(outline);
  }

  /** Each figure draws itself again. */
  private static undraw(way: Way): void {
    way.from.lap.style.removeProperty('--leaving');
    way.to.lap.style.removeProperty('--arriving');
    way.from.comet.release();
    way.to.comet.release();
  }

  /** Gives both figures back to their sections. A body has no styles but the ones of `hold`. */
  private static letGo(way: Way): void {
    LapCarry.undraw(way);
    for (const figure of [way.from, way.to]) {
      figure.section.removeAttribute('data-carried');
      figure.body.removeAttribute('style');
      for (const part of figure.sized) part.style.removeProperty('--zoom');
    }
    way.from.section.removeAttribute('data-mark-away');
  }

  private static ease(t: number): number {
    return t * t * (3 - 2 * t);
  }
}
