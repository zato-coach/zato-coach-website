/** Markup that is already escaped. */
export class Html {
  /** How much of a template the message about a missing value shows. */
  private static readonly placeLength = 60;

  readonly text: string;

  constructor(text: string) {
    this.text = text;
  }

  toString(): string {
    return this.text;
  }

  static escape(value: string): string {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }

  /**
   * A value of a template as markup. `false` is nothing. A value that is
   * missing is an error, and so is a value that is no text: a mapping of the
   * copy. `before` is the text of the template in front of the value, and the
   * message names the place with it.
   */
  static render(value: unknown, before = ''): string {
    if (value instanceof Html) return value.text;
    if (Array.isArray(value)) return value.map((item) => Html.render(item, before)).join('');
    if (value === false) return '';
    if (value === null || value === undefined) throw new Error(`A template has no value for one of its places. The place is after: ${Html.endOf(before)}`);
    if (typeof value === 'object') throw new Error(`A template has a value that is no text for one of its places. The place is after: ${Html.endOf(before)}`);
    return Html.escape(String(value));
  }

  private static endOf(text: string): string {
    return text.replace(/\s+/g, ' ').slice(-Html.placeLength);
  }
}

/** Template tag: escapes every value that is not Html. Arrays are joined. */
export function html(strings: TemplateStringsArray, ...values: unknown[]): Html {
  return new Html(strings.reduce((out, part, i) => out + part + (i < values.length ? Html.render(values[i], part) : ''), ''));
}

export function raw(markup: string): Html {
  return new Html(markup);
}
