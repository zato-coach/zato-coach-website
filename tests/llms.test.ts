import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { Copy } from '../src/build/Copy.ts';
import { LlmsText } from '../src/build/LlmsText.ts';
import { Document } from '../src/page/Document.ts';
import { builtWith, copyWith, out } from './built.ts';
import { copyOf, strings } from './inputs.ts';

const site = copyOf('site');
const hostAddress = /(?:https?|wss?):\/\/|\/\/[a-z0-9]/i;
const fileOf = (folder: string) => readFileSync(join(folder, 'llms.txt'), 'utf8');
const linksOf = (text: string) => [...text.matchAll(/^- \[([^\]]+)\]\(([^)]+)\): (.+)$/gm)].map(([, label, address]) => ({ label, address }));
/** The addresses that a link of the file can have: each named link of the site, and each page that the build wrote. */
const known = (folder: string) => [
  ...Object.keys(site.links).map((name) => new URL(site.links[name], site.url).href),
  ...readdirSync(folder).filter((name) => name.endsWith('.html')).map((name) => new URL(name === 'index.html' ? '' : name, site.url).href),
];
/** The legal copy where each page has a text. */
const legalWithText = () => {
  const legal = copyOf('legal');
  for (const entry of legal.pages) entry.body = ['A text.'];
  return legal;
};
/** The site built from legal copy where no page has a text. */
const withoutLegal = async () => {
  const legal = copyOf('legal');
  for (const entry of legal.pages) delete entry.body;
  return builtWith('legal', legal);
};
/** The copy files of the repository with `change` done to `llms.yaml`. */
const contentWith = (change: (copy: any) => void) => {
  const copy = copyOf('llms');
  change(copy);
  return copyWith({ llms: copy });
};

test('the file llms.txt is Markdown with a title, a summary in a blockquote, and a list of links in each section, in under 60 lines', async () => {
  const folder = await withoutLegal();
  const lines = fileOf(folder).split('\n');
  const copy = copyOf('llms');
  assert.deepEqual(lines.slice(0, 3), [`# ${copy.title}`, '', `> ${copy.summary.trim()}`]);
  assert.equal(lines.at(-1), '');
  assert.ok(lines.length < 60, String(lines.length));
  assert.deepEqual(
    lines.filter((line) => line.startsWith('## ')),
    copy.sections.map((section: { title: string }) => `## ${section.title}`),
  );
  const entries = copy.sections.flatMap((section: { links: object[] }) => section.links);
  assert.equal(linksOf(fileOf(folder)).length, entries.length);
  for (const entry of entries) assert.deepEqual(Object.keys(entry), ['label', 'link', 'note']);
});

test('each link of llms.txt is a full address of a named link or of a built page', async () => {
  for (const folder of [out, await builtWith('legal', legalWithText())]) {
    const addresses = known(folder);
    const links = linksOf(fileOf(folder));
    for (const { address } of links) assert.ok(addresses.includes(address), address);
  }
});

test('the links to pages of the site have the address of the site, with a slash at its end or without one', () => {
  const words = new Copy(copyWith({ legal: legalWithText() }));
  for (const url of ['https://example.org/coach', 'https://example.org/coach/']) {
    const text = new LlmsText(words, Document.address(url)).render();
    assert.ok(text.includes('](https://example.org/coach/impressum.html): '), url);
  }
});

test('the copy of llms.txt types no address: each link is a name from the links of the site', () => {
  assert.deepEqual(strings(copyOf('llms')).filter((text) => hostAddress.test(text)), []);
  assert.throws(() => new LlmsText(new Copy(contentWith((copy) => (copy.sections[0].links[0].link = 'nowhere'))), Document.address(site.url)).render(), /llms\.yaml: The copy points at the link "nowhere"/);
});

test('the Legal section has a link to each legal page that has text, as a full address, and none without a page', async () => {
  const bare = fileOf(await withoutLegal());
  assert.doesNotMatch(bare, /^## Legal$/m);
  assert.doesNotMatch(bare, /impressum|privacy\.html/);
  const legal = legalWithText();
  const written = fileOf(await builtWith('legal', legal));
  const section = written.split('## Legal\n')[1];
  assert.deepEqual(
    linksOf(section),
    legal.pages.map((entry: { title: string; link: string }) => ({ label: entry.title, address: new URL(site.links[entry.link], site.url).href })),
  );
  delete legal.pages[1].body;
  const first = linksOf(fileOf(await builtWith('legal', legal)).split('## Legal\n')[1]);
  assert.deepEqual(first.map((entry) => entry.label), [legal.pages[0].title]);
});

test('a legal page without a note in the copy of llms.txt stops the build and names the copy file', () => {
  const content = copyWith({ legal: legalWithText(), llms: { ...copyOf('llms'), legal: { title: 'Legal', notes: {} } } });
  assert.throws(() => new LlmsText(new Copy(content), Document.address(site.url)).render(), /llms\.yaml: legal\.notes has no note for the page "impressum"/);
});
