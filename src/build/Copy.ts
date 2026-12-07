import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { Html } from './Html.ts';

/** A link in the copy: its label and where it points. `Copy.link` gives the address. */
export interface LinkCopy {
  label: string;
  link: string;
}

/** Reads the copy of the site from the content folder and turns copy text into markup. */
export class Copy {
  private static readonly linksFile = 'site';

  private readonly folder: string;
  private readonly links: Record<string, string>;

  constructor(folder: string) {
    this.folder = folder;
    this.links = this.load<{ links?: Record<string, string> }>(Copy.linksFile).links ?? {};
  }

  /** A template of the copy with a value in place of each `{name}`. It stops at a name without a value, and when the copy does not have the template. */
  static fill(template: string, values: Record<string, string | number | null | undefined>): string {
    if (typeof template !== 'string') throw new Error(`The copy does not have a text that the page fills with ${Object.keys(values).map((name) => `{${name}}`).join(', ')}.`);
    return template.replace(/\{(\w+)\}/g, (_, name: string) => {
      const value = Object.hasOwn(values, name) ? values[name] : undefined;
      if (value === undefined || value === null || Number.isNaN(value)) throw new Error(`The copy "${template}" asks for {${name}}. The page has no value with that name.`);
      return String(value);
    });
  }

  /** A number stays on one line with its unit and with what it counts: "2 x 15 min", "230 W". */
  static tied(text: string): string {
    return text.replace(/(\d) (?=(?:x|W|min|bpm)\b)/g, '$1\u00a0').replace(/\bx (?=\d)/g, 'x\u00a0');
  }

  /** The description of a figure (`alt` in the copy). A figure without one stops the build: a screen reader gets nothing for it. */
  static described(alt: string | undefined): string {
    if (typeof alt !== 'string' || !alt) throw new Error('A figure has no description (alt).');
    return alt;
  }

  load<T>(name: string): T {
    return this.within(name, () => Copy.trimmed(parse(readFileSync(this.fileOf(name), 'utf8'))) as T);
  }

  /** Runs work that needs the copy of one file. An error of the work names the file. */
  within<T>(name: string, work: () => T): T {
    try {
      return work();
    } catch (error) {
      const named = `${this.fileOf(name)}: `;
      const message = (error as Error).message;
      throw message.startsWith(named) ? error : new Error(`${named}${message}`, { cause: error });
    }
  }

  /** Stops while the demo workspace is not public yet: the page links to it. */
  requirePublicDemo(): void {
    if (this.load<{ demo_public?: boolean }>(Copy.linksFile).demo_public === true) return;
    throw new Error(`content/${Copy.linksFile}.yaml says that the demo workspace is not public yet (demo_public). The site is not built for a publish before it is public.`);
  }

  /** The address of a link in the copy. `#id` is a place on the page. Any other target is a named link of the site. */
  link(target: string): string {
    if (target.startsWith('#')) return target;
    const address = this.links[target];
    if (!address) throw new Error(`The copy points at the link "${target}". content/${Copy.linksFile}.yaml does not have it.`);
    return address;
  }

  /** Copy text to markup. `code` becomes mono, **name** becomes strong, [text](target) becomes a link. */
  text(value: string): Html {
    const marked = Html.escape(value)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label: string, target: string) => `<a href="${Html.escape(this.link(target))}">${label}</a>`);
    return new Html(marked);
  }

  private fileOf(name: string): string {
    return join(this.folder, `${name}.yaml`);
  }

  /** Folded YAML text ends with a line break. This removes it at every depth. */
  private static trimmed(value: unknown): unknown {
    if (typeof value === 'string') return value.trim();
    if (Array.isArray(value)) return value.map(Copy.trimmed);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, Copy.trimmed(entry)]));
    }
    return value;
  }
}
