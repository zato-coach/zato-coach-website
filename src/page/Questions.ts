import { Copy } from '../build/Copy.ts';
import { html, type Html } from '../build/Html.ts';
import { Data } from './Data.ts';
import { Section, type SectionCopy } from './Section.ts';

interface QuestionCopy {
  id: string;
  question: string;
  answer: string[];
  rows?: { term: string; text: string }[];
  more?: string;
}

interface QuestionsCopy extends SectionCopy {
  headline: string;
  items: QuestionCopy[];
}

/** Questions and answers. Each answer is in the page and opens without the script. */
export class Questions extends Section<QuestionsCopy> {
  /** A link to `#q-<id of the question>` points at a question. */
  static readonly idPrefix = 'q-';

  /** What an answer can name of the platform list. */
  private readonly platforms: Record<string, string>;

  constructor(words: Copy) {
    super('questions', words);
    this.platforms = { platforms: Data.platformList(words) };
  }

  render(): Html {
    const copy = this.copy;
    return html`<section class="questions" id="${this.id}">
      <div class="questions__inner">
        <h2 class="head__title">${copy.headline}</h2>
        <div class="questions__list">
          ${copy.items.map((item) => this.item(item))}
        </div>
      </div>
    </section>`;
  }

  private item(item: QuestionCopy): Html {
    return html`<details class="qa" id="${Questions.idPrefix}${item.id}">
      <summary class="qa__question">${item.question}</summary>
      <div class="qa__answer">
        ${item.answer.map((paragraph) => html`<p>${this.words.text(Copy.fill(paragraph, this.platforms))}</p>`)}
        ${item.rows ? html`<dl class="qa__rows">${item.rows.map((row) => html`<div><dt class="label">${row.term}</dt><dd>${this.words.text(row.text)}</dd></div>`)}</dl>` : ''}
        ${item.more ? html`<p>${this.words.text(item.more)}</p>` : ''}
      </div>
    </details>`;
  }
}
