/**
 * A wikilink of a Markdown file: `[[file]]`. It can name a heading of the
 * file (`[[file#heading]]`) and the text that it shows (`[[file|text]]`).
 */
export class Wikilink {
  /** Its groups: the file, the heading, the text. */
  private static readonly pattern = /\[\[([^\]|#]+)(?:#([^\]|]*))?(?:\|([^\]]*))?\]\]/;

  /** The name of the file, without `.md`. */
  readonly file: string;
  /** What the link shows: its text, or the name of the file, and the heading that it names. */
  readonly label: string;

  private constructor(match: RegExpMatchArray) {
    const [, file, heading, text] = match;
    this.file = file;
    this.label = text || (heading ? `${file} > ${heading}` : file);
  }

  /** The pieces of a text in its order: a wikilink, or the text between two of them. */
  static pieces(text: string): (string | Wikilink)[] {
    const pieces: (string | Wikilink)[] = [];
    let end = 0;
    for (const match of text.matchAll(new RegExp(Wikilink.pattern, 'g'))) {
      pieces.push(text.slice(end, match.index), new Wikilink(match));
      end = match.index + match[0].length;
    }
    return [...pieces, text.slice(end)];
  }

  /** The wikilinks of a text, in its order. */
  static all(text: string): Wikilink[] {
    return Wikilink.pieces(text).filter((piece) => piece instanceof Wikilink);
  }

  /** The wikilink that a text is, when it is one and no more. */
  static whole(text: string): Wikilink | undefined {
    const match = text.match(Wikilink.pattern);
    return match && match[0] === text ? new Wikilink(match) : undefined;
  }
}
