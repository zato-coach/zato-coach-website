import type { Browser, Page } from 'playwright';
import { Viewport } from './ServedSite.ts';

interface FocusStop {
  name: string;
  problems: string[];
}

/**
 * The checks for WCAG 2.2 AA that a program can make on the served main page,
 * in a headless browser: the contrast of text (1.4.3), the size of links and
 * controls (2.5.8), the stops of the keyboard focus (2.4.7, 2.4.11), reflow
 * in a narrow window (1.4.10), larger text (1.4.4) and wider text spacing
 * (1.4.12). Each check returns one line per finding.
 *
 * The page is loaded with reduced motion and with every `<details>` open, so
 * that all of its text shows. The contrast check reads background colours. It
 * does not see a background image or a shape of a graphic behind a text.
 *
 * The motion check loads the page with motion and scrolls it in steps.
 *
 * The checks do not replace a test with a screen reader, with a touch device,
 * or by hand with the keyboard.
 */
export class AccessChecks {
  static readonly limits = { text: 4.5, largeText: 3, target: 24, reflowWidth: 320 };
  /** Font sizes of the browser in percent of the default, each with the narrowest window that the page holds it in. */
  static readonly textSizes = [
    { percent: 150, viewport: new Viewport(320, 640) },
    { percent: 200, viewport: new Viewport(390, 844) },
  ];
  /** The text spacing that WCAG 1.4.12 names. */
  private static readonly wideSpacing = '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }';
  /** The focus check ends here when the focus does not leave the page before. */
  private static readonly mostStops = 150;
  /** The motion check scrolls this share of the window height per step, and then waits until the transitions of the page are over. */
  private static readonly scrollStep = 0.125;
  private static readonly settleMilliseconds = 300;
  private static readonly reflowHeight = 640;

  private readonly url: string;
  private readonly browser: Browser;

  constructor(url: string, browser: Browser) {
    this.url = url;
    this.browser = browser;
  }

  /** Text that has too little contrast with the colour behind it. */
  async contrast(viewport: Viewport): Promise<string[]> {
    const page = await this.load(viewport);
    const found = await page.evaluate(AccessChecks.lowContrast, AccessChecks.limits);
    await page.context().close();
    return found.map((line) => `${viewport.label}: ${line}`);
  }

  /**
   * The page with motion, step by step down its scroll: text that has too
   * little contrast and stays so from one step to the next. A text that is
   * fading in changes from step to step, so it is no finding.
   */
  async motion(viewport: Viewport): Promise<string[]> {
    const page = await this.load(viewport, true);
    const end = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    const found = new Set<string>();
    let before: string[] = [];
    for (let top = 0; top <= end; top += Math.round(viewport.height * AccessChecks.scrollStep)) {
      await page.evaluate((y) => window.scrollTo(0, y), top);
      await page.waitForTimeout(AccessChecks.settleMilliseconds);
      const now = await page.evaluate(AccessChecks.lowContrast, AccessChecks.limits);
      for (const line of now) if (before.includes(line)) found.add(line);
      before = now;
    }
    await page.context().close();
    return [...found].map((line) => `${viewport.label}, with motion: ${line}`);
  }

  /** Links and controls that are smaller than the limit and do not stand in a sentence. */
  async targets(viewport: Viewport): Promise<string[]> {
    const page = await this.load(viewport);
    const found = await page.evaluate(AccessChecks.smallTargets, AccessChecks.limits.target);
    await page.context().close();
    return found.map((line) => `${viewport.label}: ${line}`);
  }

  /** Goes through the page with the Tab key. A stop must show a ring, lie in the window and not lie under the header. */
  async focus(viewport: Viewport): Promise<string[]> {
    const page = await this.load(viewport);
    const found: string[] = [];
    for (let stop = 1; stop <= AccessChecks.mostStops; stop++) {
      await page.keyboard.press('Tab');
      const state = await page.evaluate(AccessChecks.focusStop);
      if (!state) break;
      for (const problem of state.problems) found.push(`${viewport.label}: focus stop ${stop} "${state.name}" ${problem}`);
    }
    await page.context().close();
    return found;
  }

  /** The page in the narrowest window that WCAG asks for: it must not scroll sideways. */
  async reflow(): Promise<string[]> {
    const width = AccessChecks.limits.reflowWidth;
    return this.sideways(new Viewport(width, AccessChecks.reflowHeight), String(width));
  }

  /** The page with a larger font size of the browser: it must not scroll sideways. The check does not see text that lies on other text. */
  async largerText(): Promise<string[]> {
    const found: string[] = [];
    for (const { percent, viewport } of AccessChecks.textSizes) {
      found.push(...(await this.sideways(viewport, `${viewport.label}, font size ${percent} %`, `html { font-size: ${percent}% !important; }`)));
    }
    return found;
  }

  /** The page with the text spacing of WCAG 1.4.12: it must not scroll sideways. The check does not see text that lies on other text. */
  async textSpacing(viewport: Viewport): Promise<string[]> {
    return this.sideways(viewport, `${viewport.label}, wide text spacing`, AccessChecks.wideSpacing);
  }

  /** One line when the page, with `styles` added, is wider than the window. */
  private async sideways(viewport: Viewport, name: string, styles = ''): Promise<string[]> {
    const page = await this.load(viewport, false, styles);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.context().close();
    return over > 0 ? [`${name}: the page is ${over} px wider than the window`] : [];
  }

  /**
   * The page at rest: reduced motion, every `<details>` open. With `motion` it
   * is the page as a visitor gets it. With `styles` the page gets these styles
   * too: the browser then ignores the content security policy of the page,
   * which stops a style that is not from the site.
   */
  private async load(viewport: Viewport, motion = false, styles = ''): Promise<Page> {
    const size = { width: viewport.width, height: viewport.height };
    const context = await this.browser.newContext({ viewport: size, deviceScaleFactor: 1, reducedMotion: motion ? 'no-preference' : 'reduce', bypassCSP: Boolean(styles) });
    const page = await context.newPage();
    await page.goto(this.url);
    if (styles) await page.addStyleTag({ content: styles });
    await page.evaluate(async (open) => {
      await document.fonts.ready;
      for (const details of document.querySelectorAll('details')) details.open = open;
    }, !motion);
    return page;
  }

  /** Runs in the page. */
  private static readonly lowContrast = (limits: { text: number; largeText: number }): string[] => {
    type Colour = number[];
    const parse = (value: string): Colour => {
      const parts = (value.match(/[\d.]+/g) ?? []).map(Number);
      const scale = value.startsWith('color(') ? 255 : 1;
      return [parts[0] * scale, parts[1] * scale, parts[2] * scale, parts[3] ?? 1];
    };
    const over = (top: Colour, bottom: Colour): Colour => {
      const alpha = top[3] + bottom[3] * (1 - top[3]);
      return [...[0, 1, 2].map((part) => (alpha ? (top[part] * top[3] + bottom[part] * bottom[3] * (1 - top[3])) / alpha : 0)), alpha];
    };
    const light = (colour: Colour): number =>
      [0.2126, 0.7152, 0.0722].reduce((sum, weight, part) => {
        const share = colour[part] / 255;
        return sum + weight * (share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4);
      }, 0);
    const found = new Set<string>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement;
      const text = node.textContent?.trim() ?? '';
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      if (!element || !text || box.width < 2 || box.height < 2) continue;
      const style = getComputedStyle(element);
      let opacity = 1;
      let behind: Colour = [0, 0, 0, 0];
      for (let up: Element | null = element; up; up = up.parentElement) {
        const upStyle = getComputedStyle(up);
        opacity *= Number(upStyle.opacity);
        behind = over(behind, parse(upStyle.backgroundColor));
      }
      if (style.visibility !== 'visible' || opacity < 0.02) continue;
      behind = over(behind, [255, 255, 255, 1]);
      const ink = parse(element instanceof SVGElement ? style.fill : style.color);
      const [high, low] = [light(over([ink[0], ink[1], ink[2], ink[3] * opacity], behind)), light(behind)].sort((a, b) => b - a);
      const ratio = (high + 0.05) / (low + 0.05);
      const size = Number.parseFloat(style.fontSize);
      const need = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700) ? limits.largeText : limits.text;
      if (ratio < need) found.add(`contrast ${ratio.toFixed(2)}, needs ${need}: "${text.slice(0, 40)}" in <${element.localName} class="${element.getAttribute('class') ?? ''}">`);
    }
    return [...found];
  };

  /** Runs in the page. A radio button that is not drawn has the box of its label. */
  private static readonly smallTargets = (limit: number): string[] => {
    const found: string[] = [];
    for (const element of document.querySelectorAll<HTMLElement>('a[href], button, summary, input, label[for]')) {
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const inSentence = style.display === 'inline' && element.closest('p, li, dd, figcaption') !== null;
      if (box.width === 0 || style.visibility !== 'visible' || inSentence || (box.width >= limit && box.height >= limit)) continue;
      found.push(`target of ${Math.round(box.width)} x ${Math.round(box.height)} px, needs ${limit}: "${(element.textContent ?? '').trim().slice(0, 40)}" in <${element.localName} class="${element.getAttribute('class') ?? ''}">`);
    }
    return found;
  };

  /** Runs in the page. What has the focus, and what is wrong with it. Nothing when the focus has left the page. */
  private static readonly focusStop = (): FocusStop | null => {
    const element = document.activeElement as HTMLElement | null;
    if (!element || element === document.body) return null;
    const label = element.matches('input') ? document.querySelector<HTMLElement>(`label[for="${element.id}"]`) : null;
    const shown = label ?? element;
    const box = shown.getBoundingClientRect();
    const style = getComputedStyle(shown);
    const header = document.querySelector<HTMLElement>('[data-header]');
    const fixed = header !== null && getComputedStyle(header).position === 'fixed' && !header.contains(element);
    const problems = [
      style.outlineStyle === 'none' || Number.parseFloat(style.outlineWidth) === 0 ? 'shows no ring' : '',
      box.top < 0 || box.left < 0 || box.bottom > window.innerHeight + 0.5 || box.right > window.innerWidth + 0.5 ? 'is not whole in the window' : '',
      fixed && box.top < header.getBoundingClientRect().bottom - 1 ? 'lies under the header' : '',
    ];
    const name = element.getAttribute('aria-label') ?? shown.textContent ?? '';
    return { name: name.trim().replace(/\s+/g, ' ').slice(0, 40), problems: problems.filter(Boolean) };
  };
}
