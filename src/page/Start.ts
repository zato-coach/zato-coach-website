import { Copy, type LinkCopy } from '../build/Copy.ts';
import { html, type Html } from '../build/Html.ts';
import type { LapFigure } from './LapFigure.ts';
import { Section, type SectionCopy } from './Section.ts';

/** One step of a way: a text, a line to type, or both. */
export interface StepCopy {
  text?: string;
  /** A shell command, or what you type into a field. */
  line?: string;
  /** What you type to Claude Code. */
  say?: string;
}

interface WayCopy {
  id: string;
  title: string;
  steps: StepCopy[];
  after: string;
}

interface StartCopy extends SectionCopy {
  kicker: string;
  headline: string;
  lead: string;
  needs: LinkCopy;
  figure: { alt: string; label: string };
  choice: string;
  ways: WayCopy[];
  copy: { label: string; done: string };
}

/**
 * The block that gets you started: the steps in the desktop app or in a
 * terminal. One way shows at a time. A button next to each
 * line to type copies it.
 */
export class Start extends Section<StartCopy> {
  private readonly figure: LapFigure;
  /** What a line to type can name. */
  private readonly values: Record<string, string>;

  constructor(words: Copy, figure: LapFigure) {
    super('start', words);
    this.figure = figure;
    this.values = Start.lineValues(words);
  }

  render(): Html {
    const copy = this.copy;
    return html`<section class="start" id="${this.id}" data-tone="dark">
      <div class="start__inner">
        <div class="start__head">
          <p class="eyebrow label">${copy.kicker}</p>
          <h2 class="head__title">${copy.headline}</h2>
          <p class="start__lead">${this.words.text(copy.lead)}</p>
          <p class="start__needs"><a class="link" href="${this.words.link(copy.needs.link)}">${copy.needs.label}</a></p>
        </div>
        <div class="ways" data-copy-group>
          <div class="ways__tabs" role="radiogroup" aria-label="${copy.choice}">
            ${copy.ways.map((way, index) => this.tab(way, index === 0))}
          </div>
          ${copy.ways.map((way) => this.way(way))}
          <p class="visually-hidden" role="status" data-copy-status></p>
        </div>
        <figure class="start__figure">
          <div class="lap">${this.figure.body(this.figure.svgAtStart(Copy.described(copy.figure.alt)), this.figure.labels())}</div>
          <figcaption class="start__lap">${copy.figure.label}</figcaption>
        </figure>
      </div>
    </section>`;
  }

  /** The choice of a way: a radio button that looks like a tab. It works without the script. */
  private tab(way: WayCopy, chosen: boolean): Html {
    return html`<input class="ways__pick pick" type="radio" name="way" id="way-${way.id}"${chosen ? html` checked` : ''}>
      <label class="ways__tab label" for="way-${way.id}">${way.title}</label>`;
  }

  private way(way: WayCopy): Html {
    return html`<div class="way">
      <h3 class="visually-hidden">${way.title}</h3>
      <ol class="way__steps">
        ${way.steps.map((step, index) => this.step(step, `line-${way.id}-${index}`))}
      </ol>
      <p class="way__after">${this.words.text(way.after)}</p>
    </div>`;
  }

  /** A step with a text shows the text, and its line below. A step that is only a line shows as one row. */
  private step(step: StepCopy, id: string): Html {
    const typed = Start.typed(step, this.values);
    const line = typed === undefined ? '' : html`<p class="command${step.say ? ' command--said' : ''}">${this.line(typed, id)}</p>`;
    if (!step.text) return html`<li class="way__step way__step--line">${line}</li>`;
    return html`<li class="way__step"><p class="way__text">${this.words.text(step.text)}</p>${line}</li>`;
  }

  /** The line of a step as you type it. */
  static typed(step: StepCopy, values: Record<string, string>): string | undefined {
    const line = step.line ?? step.say;
    return line === undefined ? undefined : Copy.fill(line, values);
  }

  /** What a line can name: the plugin repository as `owner/name`. */
  static lineValues(words: Copy): Record<string, string> {
    return { plugin: new URL(words.link('repository')).pathname.slice(1) };
  }

  /**
   * The words of a line. The line breaks between two words. An option such as
   * `--scope` stays with its value. A word that is longer than the line breaks
   * behind a slash.
   */
  private static words(text: string): Html {
    const words = text.match(/--?\S+ \S+|\S+/g) ?? [];
    return html`${words.map((word, index) => html`${index ? ' ' : ''}<span class="command__word">${Start.parts(word)}</span>`)}`;
  }

  private static parts(word: string): Html {
    return html`${word.split(/(?<=\w\/)(?=\w)/).map((part, index) => html`${index ? html`<wbr>` : ''}${part}`)}`;
  }

  /** One line to type, and the button that copies it. The script shows the button. The line describes the button. */
  private line(text: string, id: string): Html {
    const copy = this.copy.copy;
    return html`<code class="command__text" id="${id}" data-copy-text>${Start.words(text)}</code><button class="command__copy label" type="button" aria-describedby="${id}" data-copy data-done="${copy.done}" hidden>${copy.label}</button>`;
  }
}
