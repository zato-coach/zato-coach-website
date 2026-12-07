/** The built site, as the tests read it: its folder, its main page, the names of its assets, its styles, and the text that a page shows. */
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stringify } from 'yaml';
import { SiteBuilder, SitePaths } from '../src/build/SiteBuilder.ts';

const scratchFolders: string[] = [];
process.once('exit', () => scratchFolders.forEach((folder) => rmSync(folder, { recursive: true, force: true })));

/** A new folder. It goes when the tests end. */
export function scratchFolder(): string {
  const folder = mkdtempSync(join(tmpdir(), 'zato-site-'));
  scratchFolders.push(folder);
  return folder;
}

export const out = scratchFolder();
await new SiteBuilder(out).build();
export const page = readFileSync(join(out, 'index.html'), 'utf8');
export const assets = readdirSync(join(out, 'assets'));
export const styles = readFileSync(join(out, 'assets', assets.find((name) => name.endsWith('.css'))!), 'utf8');

/** A folder with the copy of the repository, and with each entry of `changed` as the copy file of that name. */
export function copyWith(changed: Record<string, unknown>): string {
  const content = scratchFolder();
  SiteBuilder.copyFiles(SitePaths.content, content);
  for (const [name, copy] of Object.entries(changed)) writeFileSync(join(content, `${name}.yaml`), stringify(copy));
  return content;
}

/** The folder of a site that is built from the copy of the repository with `copy` as its file `name`. */
export async function builtWith(name: string, copy: unknown): Promise<string> {
  const site = scratchFolder();
  await new SiteBuilder(site, { content: copyWith({ [name]: copy }) }).build();
  return site;
}

/** The text of a page in one line: what its elements show, and the names that its labels give. */
export function shownText(markup: string): string {
  const labels = [...markup.matchAll(/aria-label="([^"]*)"/g)].map((match) => match[1]).join(' ');
  const inline = /<\/?(?:a|code|strong|wbr)\b[^>]*>/g;
  const body = markup.replace(/<script[\s\S]*?<\/script>/g, '').replace(inline, '').replace(/<[^>]+>/g, ' ');
  return plain(`${body} ${labels}`).replace(/&#39;/g, "'").replace(/\s+/g, ' ');
}

/** A text of the copy in one line, as a page shows it: without the marks of a link, of code and of strong text. */
export function shownCopy(value: string): string {
  return value.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/`|\*\*/g, '').replace(/\s+/g, ' ').trim();
}

/** The text of a piece of markup, as a reader sees it. */
export function plain(markup: string): string {
  return markup
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}
