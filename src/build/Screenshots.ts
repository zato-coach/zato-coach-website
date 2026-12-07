import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser, BrowserContextOptions, Page } from 'playwright';
import { StageTravel, type StageLayout } from '../lib/StageTravel.ts';
import type { Viewport } from './ServedSite.ts';

export interface Variant {
  name: string;
  options: BrowserContextOptions;
}

/** Takes screenshots of the served site in a headless browser. */
export class Screenshots {
  private readonly url: string;
  private readonly browser: Browser;
  private readonly folder: string;

  constructor(url: string, browser: Browser, folder: string) {
    this.url = url;
    this.browser = browser;
    this.folder = folder;
    mkdirSync(folder, { recursive: true });
  }

  /**
   * Loads the page, hands it to `take`. Returns what went wrong: requests that
   * left the site, errors of the page and of its console, sideways overflow.
   */
  async session(viewport: Viewport, variant: Variant, take: (shoot: Shooter) => Promise<void>): Promise<string[]> {
    const context = await this.browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1,
      ...variant.options,
    });
    const page = await context.newPage();
    const where = `${this.browser.browserType().name()} ${viewport.name} ${variant.name}`;
    const problems: string[] = [];
    page.on('request', (request) => {
      if (!request.url().startsWith(this.url) && !request.url().startsWith('data:')) problems.push(`${where}: request to ${request.url()}`);
    });
    page.on('pageerror', (error) => problems.push(`${where}: page error: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error' && message.text() !== Shooter.refusedStyle) problems.push(`${where}: console error: ${message.text()}`);
    });
    await page.goto(this.url, { waitUntil: 'commit' });
    await take(new Shooter(page, join(this.folder, `${viewport.name}-${variant.name}`)));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 0) problems.push(`${where}: the page is ${overflow} px wider than the window`);
    await context.close();
    return problems;
  }
}

/** The steps a screenshot run can take on one loaded page. */
export class Shooter {
  /** A walk ends when less than this share of the window height of the element is left. */
  private static readonly walkEnd = 0.45;
  /**
   * For a screenshot in WebKit, Playwright adds a style element to the page.
   * The content security policy of the page refuses it, and WebKit writes this
   * error to the console.
   */
  static readonly refusedStyle =
    "Refused to apply a stylesheet because its hash, its nonce, or 'unsafe-inline' does not appear in the style-src directive of the Content Security Policy.";

  private readonly page: Page;
  private readonly prefix: string;

  constructor(page: Page, prefix: string) {
    this.page = page;
    this.prefix = prefix;
  }

  async wait(milliseconds: number): Promise<void> {
    await this.page.waitForTimeout(milliseconds);
  }

  async shoot(name: string, fullPage = false): Promise<void> {
    await this.page.screenshot({ path: `${this.prefix}-${name}.png`, fullPage });
  }

  /** Scrolls so that the top of `selector` is `offset` pixels below the top of the window. */
  async scrollTo(selector: string, offset = 0): Promise<void> {
    await this.page.evaluate(
      ([target, shift]) => {
        const box = document.querySelector(target as string)!.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + box.top - (shift as number), behavior: 'instant' });
      },
      [selector, offset],
    );
    await this.settle();
  }

  /**
   * Scrolls the stage of a section to a share of its travel distance: 0 is
   * where the stage stops, 1 where its graphic has drawn its last state. A
   * share after the rest of the stage is the rest further down. A stage that
   * does not stay in view has no travel distance: the page then scrolls to its top.
   */
  async scrollToStage(section: string, share: number): Promise<void> {
    const stage = await this.stageOf(section);
    await this.scrollToY(stage.top - stage.pinnedAt + StageTravel.laidOut(stage).scrolledAt(share));
  }

  /**
   * Scrolls a section with a stage into the window by a share of the way: at 0
   * its top edge is at the bottom of the window, at 1 its stage is in place.
   */
  async scrollToCarry(section: string, share: number): Promise<void> {
    const stage = await this.stageOf(section);
    await this.scrollToY(stage.top - stage.window + share * (stage.window - stage.pinnedAt));
  }

  /** The stage of a section: where its travel starts in the page, the height of the window, and its layout. A stage that does not stay in view has no rest. */
  private stageOf(section: string): Promise<StageLayout & { top: number; window: number }> {
    return this.page.evaluate((selector) => {
      const part = document.querySelector<HTMLElement>(selector)!;
      const travel = part.querySelector<HTMLElement>('[data-travel]')!;
      const stage = travel.querySelector<HTMLElement>('[data-stage]')!;
      const pinned = part.dataset.live === 'pinned';
      return {
        top: window.scrollY + travel.getBoundingClientRect().top,
        window: window.innerHeight,
        travelHeight: travel.offsetHeight,
        stageHeight: stage.offsetHeight,
        pinnedAt: Number.parseFloat(getComputedStyle(stage).top) || 0,
        restHeights: pinned ? Number(getComputedStyle(travel).getPropertyValue('--rest')) : 0,
        restsAt: Number(stage.dataset.rests ?? 1),
      };
    }, section);
  }

  /** Opens every `<details>` of the page: the tables of the charts and the answers. */
  async openDetails(): Promise<void> {
    await this.page.evaluate(() => {
      for (const details of document.querySelectorAll('details')) details.open = true;
    });
    await this.settle();
  }

  /** The ids of the sections of the main page, in their order. */
  sections(): Promise<string[]> {
    return this.page.evaluate(() => Array.from(document.querySelectorAll('main > section'), (section) => section.id));
  }

  /**
   * Walks down an element: a screenshot at its top, then one after each step
   * of `step` window heights, until its end comes into the window.
   */
  async walk(selector: string, name: string, step: number): Promise<void> {
    const box = await this.page.evaluate((target) => {
      const rect = document.querySelector(target)!.getBoundingClientRect();
      return { top: window.scrollY + rect.top, height: rect.height, window: window.innerHeight };
    }, selector);
    const last = Math.max(0, box.height - box.window * Shooter.walkEnd);
    for (let offset = 0, index = 0; offset <= last; offset += step * box.window, index++) {
      await this.scrollToY(box.top + offset);
      await this.shoot(`${name}-${index}`);
    }
  }

  async scrollToY(top: number): Promise<void> {
    await this.page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), top);
    await this.settle();
  }

  async openMenu(): Promise<void> {
    await this.page.click('.header__menu-button');
    await this.settle();
  }

  async closeMenu(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await this.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await this.settle();
  }

  private async settle(): Promise<void> {
    await this.page.waitForTimeout(700);
  }
}
