import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { BuildCommand } from '../src/build/BuildCommand.ts';
import { Copy } from '../src/build/Copy.ts';
import { html, raw } from '../src/build/Html.ts';
import { SiteBuilder, SitePaths } from '../src/build/SiteBuilder.ts';
import { Document, type SiteCopy } from '../src/page/Document.ts';
import { Days } from '../src/page/Days.ts';
import { Footer } from '../src/page/Footer.ts';
import { Header } from '../src/page/Header.ts';
import { LegalPages } from '../src/page/LegalPages.ts';
import { Page } from '../src/page/Page.ts';
import { copyWith, scratchFolder } from './built.ts';
import { copyOf, demo } from './inputs.ts';

test('the files of a folder are copied with the folders they are in', () => {
  const from = mkdtempSync(join(tmpdir(), 'zato-static-'));
  const to = mkdtempSync(join(tmpdir(), 'zato-copied-'));
  mkdirSync(join(from, 'media', 'deep'), { recursive: true });
  writeFileSync(join(from, 'a.txt'), 'a');
  writeFileSync(join(from, 'media', 'deep', 'b.txt'), 'b');
  SiteBuilder.copyFiles(from, to);
  SiteBuilder.copyFiles(from, to);
  assert.deepEqual([readFileSync(join(to, 'a.txt'), 'utf8'), readFileSync(join(to, 'media', 'deep', 'b.txt'), 'utf8')], ['a', 'b']);
  for (const folder of [from, to]) rmSync(folder, { recursive: true });
});

test('a build removes the files of an earlier build from the folder of the site', async () => {
  const site = scratchFolder();
  const earlier = ['old-page.html', join('assets', 'main-OLD.css')];
  mkdirSync(join(site, 'assets'));
  for (const file of earlier) writeFileSync(join(site, file), 'old');
  await new SiteBuilder(site).build();
  for (const file of earlier) assert.ok(!existsSync(join(site, file)), file);
  assert.ok(existsSync(join(site, 'index.html')));
});

test('values are escaped, Html is not', () => {
  assert.equal(html`<p title="${'a "b" & <c>'}">${raw('<b>x</b>')}${['1', '2']}${false}</p>`.text, '<p title="a &quot;b&quot; &amp; &lt;c&gt;"><b>x</b>12</p>');
});

test('a template stops at a value that is missing and names the place: false and an empty text are nothing', () => {
  const copy: { headline?: string; notes: (string | null)[] } = { notes: ['a', null] };
  assert.throws(() => html`<header>
    <h2 class="head__title">${copy.headline}</h2></header>`, /after: <header> <h2 class="head__title">$/);
  assert.throws(() => html`<ul>${copy.notes}</ul>`, /after: <ul>$/);
  assert.equal(html`<p>${false}${''}${0}</p>`.text, '<p>0</p>');
  assert.throws(() => html`<p class="lead">${{ text: 'A mapping' }}</p>`, /A template has a value that is no text for one of its places\. The place is after: <p class="lead">$/);
});

test('copy text turns code, strong words and links into markup: a named link of the site with its address escaped, or a place on the page', () => {
  const copy = new Copy(SitePaths.content);
  assert.equal(copy.text('a `b` <c>').text, 'a <code>b</code> &lt;c&gt;');
  assert.equal(copy.text('open **Add it** (**+**), 2 * 3 * 4').text, 'open <strong>Add it</strong> (<strong>+</strong>), 2 * 3 * 4');
  assert.equal(copy.text('[here](repository) and [there](#loop)').text, `<a href="${copy.link('repository')}">here</a> and <a href="#loop">there</a>`);
  assert.throws(() => copy.text('[x](nowhere)'), /nowhere/);
  const site = copyOf('site');
  const withSearch = new Copy(copyWith({ site: { ...site, links: { ...site.links, search: 'https://example.org/?a=1&b="2"' } } }));
  assert.equal(withSearch.text('[here](search)').text, '<a href="https://example.org/?a=1&amp;b=&quot;2&quot;">here</a>');
});

test('a template of the copy takes its values by name, and a name without a value is an error', () => {
  assert.equal(Copy.fill('{n} of {all}, {n} again, {none}{zero}', { n: 2, all: 'five', none: '', zero: 0 }), '2 of five, 2 again, 0');
  for (const all of [{}, { all: undefined }, { all: null }, { all: NaN }]) assert.throws(() => Copy.fill('{n} of {all}', { n: 2, ...all }), /\{all\}/);
  assert.throws(() => Copy.fill(undefined as unknown as string, { n: 2, all: 5 }), /does not have a text that the page fills with \{n\}, \{all\}\./);
});

test('a copy file that is no YAML is an error that names the file, and so is an error of work on a copy file', () => {
  const folder = mkdtempSync(join(tmpdir(), 'zato-copy-'));
  writeFileSync(join(folder, 'site.yaml'), 'links: {}\n');
  writeFileSync(join(folder, 'broken.yaml'), 'rows: [1\n');
  const copy = new Copy(folder);
  assert.throws(() => copy.load('broken'), /broken\.yaml: .*line 2/s);
  assert.throws(() => copy.within('loop', () => (undefined as unknown as { lead: string }).lead), /loop\.yaml: Cannot read properties of undefined/);
  assert.equal(copy.within('loop', () => 'done'), 'done');
  rmSync(folder, { recursive: true });
});

/** The main page of the copy of the repository with a change of one copy file. */
function mainPageWith(name: string, change: (copy: any) => void): string {
  const changed = copyOf(name);
  change(changed);
  const copy = new Copy(copyWith({ [name]: changed }));
  const site = copy.load<SiteCopy>('site');
  const frame = new Document(site, { script: 'a.js', styles: 'a.css', serifFont: 'a.woff2', monoFonts: [] });
  return new Page(copy, demo, frame, new Header(site, copy.link('repository'), SitePaths.lockup), new Footer(copy)).render();
}

test('a figure without its description stops the build: an alt of the copy that is missing or empty', () => {
  const alts: [file: string, holder: (copy: any) => Record<string, unknown>, key: string][] = [
    ['top', (copy) => copy.figure, 'alt'],
    ['agent', (copy) => copy.figure, 'alt'],
    ['loop', (copy) => copy.stage, 'alt'],
    ['method', (copy) => copy.alt, 'persona'],
    ['method', (copy) => copy.alt, 'context'],
    ['method', (copy) => copy.alt, 'rest'],
    ['data', (copy) => copy.figure, 'alt'],
    ['start', (copy) => copy.figure, 'alt'],
  ];
  for (const [file, holder, key] of alts) {
    const message = new RegExp(`/${file}\\.yaml: A figure has no description \\(alt\\)\\.$`);
    assert.ok(holder(copyOf(file))[key], `${file} ${key}`);
    assert.throws(() => mainPageWith(file, (copy) => (holder(copy)[key] = '')), message, `${file} ${key}, empty`);
    assert.throws(() => mainPageWith(file, (copy) => (holder(copy)[key] = ' \n')), message, `${file} ${key}, blank`);
    assert.throws(() => mainPageWith(file, (copy) => delete holder(copy)[key]), message, `${file} ${key}, missing`);
  }
});

test('a section that does not get a text that it needs stops the build, and the message names its copy file', () => {
  const cases: [string, (copy: any) => void, RegExp][] = [
    ['loop', (copy) => delete copy.stage.readout_change, /loop\.yaml: The copy does not have a text that the page fills with \{from\}, \{to\}, \{unit\}\./],
    ['top', (copy) => delete copy.figure.caption, /top\.yaml: A template has no value for one of its places\. The place is after: .*<figcaption class="top__caption">$/],
    ['coach', (copy) => delete copy.lead, /coach\.yaml: Cannot read properties of undefined/],
    ['data', (copy) => copy.platforms.names.push('Strava', 'Wahoo'), /^Error: [^:]+data\.yaml: The figure of the agent has no place for so many platforms\.$/],
    ['data', (copy) => (copy.platforms.current = 'Strava'), /data\.yaml: The platform of the demo workspace \(current: Strava\) is not in the list of the platforms \(names\)\./],
  ];
  for (const [name, change, message] of cases) assert.throws(() => mainPageWith(name, change), message, name);
});

test('the build stops when the copyright line does not have the name of a person, or has the names in another order than the people', () => {
  const stops = (change: (copy: any) => void, name: string) => {
    const message = `footer.yaml: The copyright line (copyright) does not have the name "${name}" of a person (people), or it has the names in another order. The people are in the order of the line.`;
    assert.throws(() => mainPageWith('footer', change), (error: Error) => error.message.endsWith(message), name);
  };
  stops((copy) => copy.people.push({ name: 'Nobody', label: 'Nobody on LinkedIn', link: 'repository' }), 'Nobody');
  stops((copy) => copy.people.reverse(), copyOf('footer').people[0].name);
});

test('the header shows the lockup file with its label and its two colours handed over, and a file without one of them stops the build', () => {
  const site = copyOf('site');
  const lockup = readFileSync(SitePaths.lockup, 'utf8');
  const folder = scratchFolder();
  const headerWith = (name: string, svg: string) => {
    writeFileSync(join(folder, name), svg);
    return new Header(site, 'https://example.org/', join(folder, name)).render('./').text;
  };
  const shown = headerWith('lockup.svg', lockup);
  assert.match(shown, /<svg xmlns="[^"]+" viewBox="[^"]+" class="lockup" aria-hidden="true">\s*<path class="lockup__mark" /);
  assert.equal(shown.split('stroke="currentColor"').length - 1, 1);
  assert.doesNotMatch(shown, /<title>|<!--|#0E6F78|#132326|aria-label="Zato"/);
  const changes: [name: string, from: string, to: string][] = [['fill', '#0E6F78', '#0E6F79'], ['stroke', '#132326', '#132327'], ['label', 'aria-label="Zato"', 'aria-label="Zato coach"']];
  for (const [name, from, to] of changes) {
    assert.ok(lockup.includes(from), name);
    assert.throws(() => headerWith(`${name}.svg`, lockup.replace(from, to)), new RegExp(`The lockup .*${name}\\.svg does not have .*${from}`), name);
  }
});

test('a day is written short, with its weekday or with its year, and a later day can be in the next month', () => {
  assert.deepEqual([Days.short('2026-11-09'), Days.withWeekday('2026-11-19'), Days.withYear('2026-11-09')], ['Nov 9', 'Thu Nov 19', 'Nov 9, 2026']);
  assert.equal(Days.later('2026-11-28', 6), '2026-12-04');
});

test('the check for a publish stops while a legal page has no text, and names the page: a page with headings only has no text', () => {
  const folder = mkdtempSync(join(tmpdir(), 'zato-legal-'));
  writeFileSync(join(folder, 'site.yaml'), 'links: {}\n');
  const pages = (privacy: string) => writeFileSync(join(folder, 'legal.yaml'), `pages:\n  - { title: Impressum, body: [An address.] }\n  - ${privacy}\n`);
  for (const none of ['{ title: Privacy }', '{ title: Privacy, body: [] }', '{ title: Privacy, body: [""] }', '{ title: Privacy, body: [~] }', '{ title: Privacy, body: "" }', '{ title: Privacy, body: [{ heading: Scope }] }']) {
    pages(none);
    assert.throws(() => LegalPages.requireText(new Copy(folder)), /legal\.yaml has no text \(body\) for: Privacy\./, none);
  }
  for (const some of ['{ title: Privacy, body: [A notice.] }', '{ title: Privacy, body: A notice. }']) {
    pages(some);
    LegalPages.requireText(new Copy(folder));
  }
  rmSync(folder, { recursive: true });
});

test('the build stops at an argument that it does not know, with one message and no stack trace', () => {
  const run = spawnSync(process.execPath, ['scripts/build.ts', '--publsh'], { encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.equal(run.stderr.trim(), 'The build takes --publish and no other argument. It got: --publsh');
  assert.equal(run.stdout, '');
});

test('the build for a publish runs both checks before it writes a file: a stop says why in one message, and the folder of the site stays as it is', async () => {
  const legal = copyOf('legal');
  const pages = (body: string[]) => ({ ...legal, pages: legal.pages.map((page: object) => ({ ...page, body })) });
  const site = (demoPublic: boolean) => ({ ...copyOf('site'), demo_public: demoPublic });
  const run = async (args: string[], copy: Record<string, unknown>) => {
    const out = scratchFolder();
    const said: string[] = [];
    writeFileSync(join(out, 'kept.txt'), '');
    const code = await new BuildCommand(out, copyWith(copy), { log: (line) => said.push(line), error: (line) => said.push(line) }).run(args);
    return { code, said, out, files: readdirSync(out, { recursive: true }) };
  };
  const stops: [copy: Record<string, unknown>, message: RegExp][] = [
    [{ legal: pages([]), site: site(true) }, /^content\/legal\.yaml has no text \(body\) for: /],
    [{ legal: pages(['A text.']), site: site(false) }, /^content\/site\.yaml says that the demo workspace is not public yet \(demo_public\)\./],
  ];
  for (const [copy, message] of stops) {
    const stopped = await run(['--publish'], copy);
    assert.equal(stopped.code, 1);
    assert.equal(stopped.said.length, 1);
    assert.match(stopped.said[0], message);
    assert.deepEqual(stopped.files, ['kept.txt']);
    assert.equal((await run([], copy)).code, 0);
  }
  const built = await run(['--publish'], { legal: pages(['A text.']), site: site(true) });
  assert.deepEqual([built.code, built.said], [0, [`Built ${built.out}/`]]);
  assert.ok(existsSync(join(built.out, 'index.html')));
  assert.ok(!existsSync(join(built.out, 'kept.txt')));
});

test('the check for a publish stops while the demo workspace is not public yet, and names the key', () => {
  const folder = mkdtempSync(join(tmpdir(), 'zato-demo-'));
  const site = (key: string) => writeFileSync(join(folder, 'site.yaml'), `links: {}\n${key}\n`);
  for (const closed of ['demo_public: false', '', 'demo_public: "yes"']) {
    site(closed);
    assert.throws(() => new Copy(folder).requirePublicDemo(), /site\.yaml says that the demo workspace is not public yet \(demo_public\)\./, closed);
  }
  site('demo_public: true');
  new Copy(folder).requirePublicDemo();
  rmSync(folder, { recursive: true });
});
