import { html, type Html } from '../build/Html.ts';
import { LapFigure } from './LapFigure.ts';

/**
 * The robot head: the coach as an agent. Its lines have the round ends of the
 * mark. The styles set its size.
 */
export class AgentHead {
  /** The box of the drawing. */
  static readonly box = { width: 40, height: 36 };
  /** The middle of the dot of the antenna, in the box. */
  static readonly antenna = { x: 20, y: 3.4 };
  /** The left and the right end of the head, at the height of its ears, in the box. */
  static readonly ears = { left: 2, right: 38, y: 21 };
  /** The width of the head as a percentage of the side of a lap figure: inside the mark, and grown. */
  static readonly sizes = { small: 12, large: 26 };

  /** A width of `sizes` in units of the box of the mark. */
  static widthIn(percent: number): number {
    return (LapFigure.side * percent) / 100;
  }

  /** The head in the middle of the infield of a lap figure, on top of its SVG. `more` adds attributes. */
  static render(figure: LapFigure, more: Html | string = ''): Html {
    const style = `${figure.at(LapFigure.infield)};--small:${AgentHead.sizes.small};--large:${AgentHead.sizes.large}`;
    return html`<svg class="agent-head lap__agent" viewBox="${AgentHead.viewBox}" aria-hidden="true" style="${style}" ${more}>${AgentHead.lines()}</svg>`;
  }

  /** The head as a small sign for the coach, beside a text. */
  static sign(): Html {
    return html`<svg class="agent-head" viewBox="${AgentHead.viewBox}" aria-hidden="true">${AgentHead.lines()}</svg>`;
  }

  private static get viewBox(): string {
    return `0 0 ${AgentHead.box.width} ${AgentHead.box.height}`;
  }

  private static lines(): Html {
    const { antenna, ears } = AgentHead;
    return html`<path d="M${antenna.x} 9.2V${antenna.y}"/>
      <circle class="agent-head__dot" cx="${antenna.x}" cy="${antenna.y}" r="2.3"/>
      <rect class="agent-head__skull" x="5.4" y="9.2" width="29.2" height="23.6" rx="8.2"/>
      <path d="M${ears.left} ${ears.y - 2.6}v5.2M${ears.right} ${ears.y - 2.6}v5.2"/>
      <circle class="agent-head__dot" cx="14.6" cy="${ears.y}" r="2"/>
      <circle class="agent-head__dot" cx="25.4" cy="${ears.y}" r="2"/>`;
  }
}
