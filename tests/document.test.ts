import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { Copy } from '../src/build/Copy.ts';
import { html } from '../src/build/Html.ts';
import { SitePaths } from '../src/build/SiteBuilder.ts';
import { RestoredPlace } from '../src/client/RestoredPlace.ts';
import { Document } from '../src/page/Document.ts';
import { LegalPages } from '../src/page/LegalPages.ts';
import { copyOf, strings } from './inputs.ts';
import { out, page, assets, builtWith, shownText, shownCopy, styles } from './built.ts';

/** The copy files whose text is not on the main page: the head of the document, the other pages and `llms.txt`. */
const notOnThePage = ['site', 'legal', 'llms'];
/** A text for a legal page: a heading, a paragraph with a line break, an empty item, a paragraph with a dash and a link. */
const legalText = [{ heading: 'Angaben gemäß § 5 DDG' }, 'Jane Doe & Co.\nExample Street 1', '', 'Mo–Fr: the code is on [GitHub](repository).'];
/** The legal copy with `legalText` in German for its first page, and no text for the pages after it. */
const legal = copyOf('legal');
const [withText, ...withoutText] = legal.pages;
withText.body = legalText;
withText.lang = 'de';
for (const entry of withoutText) delete entry.body;
/** The folder of the site with the copy `legal`. */
const written = await builtWith('legal', legal);
/** The pages of the site, and the pages of the site with a legal text. */
const pageFiles: string[] = [out, written].flatMap((site) => readdirSync(site).filter((name) => name.endsWith('.html')).map((name) => join(site, name)));

test('the page holds all prose of the copy files without the script', () => {
  const text = shownText(page);
  const files = readdirSync(SitePaths.content).map((name) => name.replace('.yaml', ''));
  for (const file of files.filter((name) => !notOnThePage.includes(name))) {
    const prose = (entry: string) => entry.includes(' ') && !entry.startsWith('#') && !entry.includes('{');
    for (const value of strings(copyOf(file)).filter(prose)) {
      assert.ok(text.includes(shownCopy(value)), `${file}: ${shownCopy(value)}`);
    }
  }
});

/** The start of an address on a host. */
const hostAddress = /(?:https?|wss?):\/\/|\/\/[a-z0-9]/i;
/** Where a page names a host and loads nothing from it: a link to follow, the address of the page itself, and the name of a namespace. */
const namesAHost: [tag: RegExp, attribute: RegExp][] = [
  [/^<a\s/, /\shref="[^"]*"/],
  [/^<link rel="canonical"\s/, /\shref="[^"]*"/],
  [/^<meta property="og:/, /\scontent="[^"]*"/],
  [/^<svg\s/, /\sxmlns="http:\/\/www\.w3\.org\/2000\/svg"/],
];

/**
 * The tags, the scripts and the styles of a page that have the address of a
 * host where the page could load from it. The text that a page shows loads
 * nothing: it is all that is left of the page without them.
 */
function hostLoads(markup: string): string[] {
  const code: string[] = [];
  const withoutCode = markup.replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(?=<\/\2>)/g, (_, open: string, __, content: string) => {
    code.push(content);
    return open;
  });
  const tag = /<[^>]*>/g;
  assert.doesNotMatch(withoutCode.replace(tag, ''), /[<>]/);
  const tags = (withoutCode.match(tag) ?? []).map((found) => namesAHost.reduce((rest, [which, attribute]) => (which.test(rest) ? rest.replace(attribute, '') : rest), found));
  return [...tags, ...code].filter((part) => hostAddress.test(part));
}

test('no page, no style and no script of the site has the address of another host, but for a link to follow, the address of the page itself and the name of a namespace', () => {
  for (const file of pageFiles) {
    assert.deepEqual(hostLoads(readFileSync(file, 'utf8')), [], file);
  }
  for (const file of assets.filter((name) => /\.(css|js)$/.test(name))) {
    assert.doesNotMatch(readFileSync(join(out, 'assets', file), 'utf8'), hostAddress, file);
  }
});

test('a page that could load from another host is found, with any tag, attribute and quotes', () => {
  const loads = [
    `<img src='https://example.org/a.png'>`,
    '<img src=https://example.org/a.png>',
    '<img src="//example.org/a.png">',
    '<image xlink:href="https://example.org/a.png"/>',
    '<link rel="preload" as="image" imagesrcset="https://example.org/a.png 2x">',
    '<a href="https://example.org/" ping="https://example.org/ping">',
    '<form action="https://example.org/">',
    '<meta http-equiv="refresh" content="0; url=https://example.org/">',
    '<p style="background: url(//example.org/a.png)">',
    '<script>new WebSocket("wss://" + host)</script>',
    '<style>@import "https://example.org/a.css";</style>',
  ];
  for (const load of loads) assert.equal(hostLoads(`<main>${load}<p>Text</p></main>`).length, 1, load);
  assert.deepEqual(hostLoads('<a class="link" href="https://example.org/">https://example.org/</a><script src="assets/main.js"></script>'), []);
});

test('each page has a content security policy: files of the site only, each inline script of the page by its hash, and style attributes on the page that has them', () => {
  const hash = (script: string) => `'sha256-${createHash('sha256').update(script).digest('base64')}'`;
  const ownFilesOnly = { 'style-src': ["'self'"], 'img-src': ["'self'"], 'font-src': ["'self'"], 'base-uri': ["'none'"], 'form-action': ["'none'"] };
  for (const file of pageFiles) {
    const text = readFileSync(file, 'utf8');
    const [meta, content] = text.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/) ?? [];
    assert.ok(meta, file);
    assert.ok(text.indexOf(meta) < text.search(/<(?:link|script|style)\b/), file);
    const policy = Object.fromEntries(content.split('; ').map((directive) => [directive.split(' ')[0], directive.split(' ').slice(1)]));
    const inline = [...text.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => hash(match[1]));
    const handlers = [...text.matchAll(/\son[a-z]+="([^"]*)"/g)].map((match) => hash(match[1]));
    const scripts = text.includes('<script') ? { 'script-src': ["'self'", ...inline], 'script-src-attr': ["'unsafe-hashes'", ...handlers] } : {};
    const styles = /\sstyle="/.test(text) ? { 'style-src-attr': ["'unsafe-inline'"] } : {};
    assert.deepEqual(policy, { 'default-src': ["'none'"], ...scripts, ...styles, ...ownFilesOnly }, file);
  }
  assert.ok(page.includes('<script>') && / onerror="/.test(page));
});

test('the script in the head takes the class js off when the script of the page stops with an error before it has started the page', () => {
  const [, script] = page.match(/<script>([\s\S]*?)<\/script>/)!;
  const classes = new Set<string>();
  const list = { add: (name: string) => classes.add(name), remove: (name: string) => classes.delete(name), contains: (name: string) => classes.has(name) };
  let onError = () => {};
  new Function('document', 'addEventListener', script)({ documentElement: { classList: list } }, (type: string, listener: () => void) => {
    assert.equal(type, 'error');
    onError = listener;
  });
  assert.deepEqual([...classes], ['js']);
  new RestoredPlace({ classList: list } as unknown as HTMLElement).release();
  onError();
  assert.ok(classes.has('js'));
  classes.clear();
  classes.add('js');
  onError();
  assert.deepEqual([...classes], []);
});

test('the script of the page calls nothing that is newer than its bundle target', () => {
  const script = readFileSync(join(out, 'assets', assets.find((name) => name.endsWith('.js'))!), 'utf8');
  const newer = /\.(findLast|findLastIndex|toSorted|toReversed|toSpliced|groupBy|withResolvers|fromAsync|isWellFormed|toWellFormed|union|intersection|difference|symmetricDifference|isSubsetOf|isSupersetOf|isDisjointFrom)\(/;
  assert.doesNotMatch(script, newer);
});

test('the license text of each font family is next to the fonts of the site, and the styles name it', () => {
  const families = readdirSync('src/fonts');
  assert.ok(families.length >= 2);
  for (const family of families) {
    const texts = assets.filter((name) => name.startsWith(`${family}-`) && name.endsWith('.txt'));
    assert.equal(texts.length, 1, family);
    assert.match(readFileSync(join(out, 'assets', texts[0]), 'utf8'), /SIL Open Font License, Version 1\.1/, family);
    assert.ok(styles.includes(texts[0]), family);
  }
});

test('the main page loads each font file of the site before its styles ask for it, and a legal page the font of its text', () => {
  const early = (file: string) => [...readFileSync(file, 'utf8').matchAll(/<link rel="preload" href="([^"]+)" as="font" type="font\/woff2" crossorigin>/g)].map((match) => match[1]);
  const fonts = (site: string) => readdirSync(join(site, 'assets')).filter((name) => name.endsWith('.woff2')).map((name) => `assets/${name}`);
  assert.equal(fonts(out).length, 3);
  assert.deepEqual(early(join(out, 'index.html')).sort(), fonts(out).sort());
  assert.deepEqual(early(join(written, copyOf('site').links[withText.link])), fonts(written).filter((font) => font.includes(Document.fontNames.serif)));
});

test('each address of the site is relative, so the site works at any address and in any folder', () => {
  for (const file of pageFiles) {
    const text = readFileSync(file, 'utf8');
    const addresses = [...text.matchAll(/\s(?:href|src|srcset|action|poster)="([^"]+)"/g)].map((match) => match[1]);
    assert.ok(addresses.length >= 3, file);
    for (const address of addresses) assert.ok(!address.startsWith('/'), `${file}: ${address}`);
  }
  for (const file of assets.filter((name) => /\.(css|js)$/.test(name))) {
    assert.ok(!/url\(\s*["']?\//.test(readFileSync(join(out, 'assets', file), 'utf8')), file);
  }
});

test('each file that a page names by a relative address is a file of the built site', () => {
  const onAHost = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
  for (const file of pageFiles) {
    const addresses = [...readFileSync(file, 'utf8').matchAll(/\s(?:href|src)="([^"#?]+)/g)].map((match) => match[1]).filter((address) => !onAHost.test(address));
    assert.ok(addresses.length >= 5, file);
    for (const address of addresses) assert.ok(existsSync(join(dirname(file), address.endsWith('/') ? `${address}index.html` : address)), `${file}: ${address}`);
  }
});

test('the canonical link, the address of the page and the picture of the social preview have the address of site.yaml, with a slash at its end or without one', () => {
  const site = copyOf('site');
  const picture = Document.socialImage.file;
  const headOf = (url: string) => new Document({ ...site, url }, { script: 'a.js', styles: 'a.css', serifFont: 'a.woff2', monoFonts: [] }).render({ title: 'A title', description: 'A description', file: '', plain: false }, html``);
  for (const url of ['https://example.org/coach', 'https://example.org/coach/']) {
    const head = headOf(url);
    assert.ok(head.includes('<link rel="canonical" href="https://example.org/coach/">'), url);
    assert.ok(head.includes('<meta property="og:url" content="https://example.org/coach/">'), url);
    assert.ok(head.includes(`<meta property="og:image" content="https://example.org/coach/${picture}">`), url);
  }
  for (const url of ['example.org/coach', '//example.org', 'https://']) assert.throws(() => headOf(url), /The address of the site \(url in site\.yaml\) is ".*"\. .* a full address/, url);
  const address = site.url.replace(/\/?$/, '/');
  assert.ok(page.includes(`<link rel="canonical" href="${address}">`));
  assert.ok(page.includes(`<meta property="og:image" content="${address}${picture}">`));
  assert.ok(existsSync(join(out, picture)));
});

test('the main page is open to search engines: it has no robots meta', () => {
  assert.doesNotMatch(page, /<meta name="robots"/i);
  assert.doesNotMatch(page, /noindex/i);
});

test('the frame of the browser around a page has the colour of the page: the theme colour is `--paper` of the styles', () => {
  const paper = styles.match(/--paper:\s*(#[0-9a-f]{6})\b/)![1];
  for (const file of pageFiles) assert.ok(readFileSync(file, 'utf8').includes(`<meta name="theme-color" content="${paper}">`), file);
});

test('the headline as built is the stem and the first term, and the text of the social preview quotes it', () => {
  const top = copyOf('top');
  const headline = `${top.headline_stem} ${top.headline_terms[0]}`;
  const alt: string = copyOf('site').social_image_alt;
  assert.ok(page.includes(`<h1 class="top__headline" aria-label="${headline}">`));
  assert.ok(alt.includes(`"${headline}"`), alt);
  assert.ok(page.includes(`<meta property="og:image:alt" content="${alt.replace(/"/g, '&quot;')}">`));
});

test('the menu lists the sections of the page in their order', () => {
  const sections = [...page.matchAll(/<section class="[^"]*" id="([^"]+)"/g)].map((match) => match[1]);
  const menu = page.split('<ol class="menu__list">')[1].split('</ol>')[0];
  assert.deepEqual([...menu.matchAll(/<a href="#([^"]+)">/g)].map((match) => match[1]), sections);
});

test('each link to a place on the page finds that place', () => {
  const targets = [...new Set([...page.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]))];
  assert.ok(targets.length > 10);
  for (const target of targets) assert.equal(page.split(` id="${target}"`).length - 1, 1, target);
});

test('the footer has the copyright line, and after each name the LinkedIn mark as a plain link to the page of that person', () => {
  const { copyright, people } = copyOf('footer');
  const links = copyOf('site').links;
  const footer = page.split('<footer')[1].split('</footer>')[0];
  assert.ok(shownText(footer).includes(copyright), shownText(footer));
  assert.ok(people.length);
  for (const person of people) {
    const address: string = links[person.link];
    assert.match(address, /^https:\/\/www\.linkedin\.com\/in\/[a-z0-9-]+\/$/, person.name);
    const link = `<span class="footer__person">${person.name}<a class="footer__profile" href="${address}" aria-label="${person.label}"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="`;
    assert.equal(footer.split(link).length - 1, 1, person.name);
    assert.ok(person.label.includes(person.name), person.label);
  }
  assert.equal(page.split('linkedin.com').length - 1, people.length);
});

test('a legal page is built and has its link in the footer when it has text, and only then', () => {
  const links = copyOf('site').links;
  const sites: [folder: string, copy: typeof legal][] = [[out, copyOf('legal')], [written, legal]];
  for (const [folder, copy] of sites) {
    const main = readFileSync(join(folder, 'index.html'), 'utf8');
    for (const entry of copy.pages) {
      const file: string = links[entry.link];
      const hasText = LegalPages.hasText(entry);
      assert.equal(existsSync(join(folder, file)), hasText, file);
      assert.equal(main.split(`href="${file}"`).length - 1, hasText ? 1 : 0, file);
      if (hasText) assert.ok(main.split('<ul class="footer__links">')[1].includes(`<li><a href="${file}">${entry.title}</a></li>`), file);
    }
  }
  assert.ok(legal.pages.length >= 2);
  assert.deepEqual(readdirSync(written).filter((name) => name.endsWith('.html')).sort(), ['index.html', links[withText.link]].sort());
});

test('a legal page has the name of the site in its title, shows each heading and each paragraph of its text with its line breaks and its links, runs no script and stays out of search engines', () => {
  const links = copyOf('site').links;
  const text = readFileSync(join(written, links[withText.link]), 'utf8');
  assert.match(legal.document_title, /Zato.*\{title\}|\{title\}.*Zato/);
  assert.ok(text.includes(`<title>${Copy.fill(legal.document_title, { title: withText.title })}</title>`));
  const main = text.split('<main class="plain">')[1].split('</main>')[0];
  const shown = [...main.matchAll(/<(h1|h2|p) class="plain__(?:title|heading|body)">([\s\S]*?)<\/\1>/g)].map((match) => `${match[1]}: ${match[2]}`);
  assert.deepEqual(shown, [
    `h1: ${withText.title}`,
    'h2: Angaben gemäß § 5 DDG',
    'p: Jane Doe &amp; Co.\nExample Street 1',
    `p: Mo–Fr: the code is on <a href="${links.repository}">GitHub</a>.`,
  ]);
  assert.equal(shown.length - 1, LegalPages.blocks(withText).length);
  assert.ok(text.includes(`<a class="link" href="${links[legal.back.link]}">${legal.back.label}</a>`));
  assert.ok(text.includes('<meta name="robots" content="noindex">'));
  assert.ok(!text.includes('<script'));
  assert.match(styles, /\.plain__body\{[^}]*white-space:pre-line/);
});

test('the title and the text of a legal page have the language that the copy gives the page, and the rest of the page has the language of the site', async () => {
  const links = copyOf('site').links;
  const partOf = (site: string) => readFileSync(join(site, links[withText.link]), 'utf8').match(/<html lang="([a-z]+)">[\s\S]*<div class="plain__text"( lang="[^"]*")?>\s*<h1 /)!.slice(1);
  assert.deepEqual(partOf(written), ['en', ' lang="de"']);
  const inEnglish = structuredClone(legal);
  delete inEnglish.pages[0].lang;
  assert.deepEqual(partOf(await builtWith('legal', inEnglish)), ['en', undefined]);
});

test('a legal page is not built with a language that is no language tag, or with an item in its text that is no paragraph and no heading: the message names the keys of such an item', async () => {
  const withFirstPage = (change: (page: any) => void) => {
    const changed = structuredClone(legal);
    change(changed.pages[0]);
    return builtWith('legal', changed);
  };
  await assert.rejects(withFirstPage((entry) => (entry.lang = 'German')), /legal\.yaml: The language \(lang\) of "Impressum" is "German"\. It is a language tag: de, or en-GB\./);
  const inQuotes = 'a paragraph with ": " in it or ":" at its end goes in quotes or after "- |". A heading is "heading: The heading".';
  const items: [item: unknown, fault: string][] = [
    [{ 'Last update': '5 December 2026' }, `The item has the key "Last update": ${inQuotes}`],
    [{ Kontakt: null }, `The item has the key "Kontakt": ${inQuotes}`],
    [{ Telefon: 1, 'E-Mail': 'x' }, `The item has the keys "Telefon", "E-Mail": ${inQuotes}`],
    [{ headline: 'A heading' }, `The item has the key "headline": ${inQuotes}`],
    [{ heading: '' }, `The item has the key "heading": ${inQuotes}`],
    [{ heading: null }, `The item has the key "heading": ${inQuotes}`],
    [7, 'The item is 7. A heading is "heading: The heading".'],
  ];
  for (const [item, fault] of items) {
    const stopped = (error: Error) => error.message.endsWith(`legal.yaml: The text (body) of "Impressum" has an item that is no paragraph and no heading. ${fault}`);
    await assert.rejects(withFirstPage((entry) => entry.body.push(item)), stopped, JSON.stringify(item));
  }
});
