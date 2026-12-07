import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser } from 'playwright';
import { AgentHead } from '../page/AgentHead.ts';
import { Document } from '../page/Document.ts';
import { LapFigure, type Station } from '../page/LapFigure.ts';
import { Copy } from './Copy.ts';
import { html, raw, type Html } from './Html.ts';
import { ServedSite } from './ServedSite.ts';
import { SitePaths } from './SiteBuilder.ts';

interface Image {
  file: string;
  width: number;
  height: number;
  /** True leaves the background of the image clear. */
  clear: boolean;
  body: Html;
}

interface CardCopy {
  headline_stem: string;
  headline_terms: string[];
}

/**
 * Draws the images of the site that are not vector files: the social preview
 * and the PNG icons. Each image is a small page with the styles of the site,
 * taken as a screenshot.
 */
export class SiteImages {
  private static readonly touchIcon = { file: 'apple-touch-icon.png', size: 180, mark: 128 };
  private static readonly smallIcon = { file: 'favicon-32.png', size: 32 };
  private static readonly cardStyles = `
    body { margin: 0; }
    .card { box-sizing: border-box; height: 100vh; padding: 0 84px; display: grid; grid-template-columns: minmax(0, 1fr) 430px; column-gap: 56px; align-items: center; background: var(--paper); color: var(--ink); }
    .card__text { display: grid; gap: 40px; justify-items: start; }
    .card__lockup svg { display: block; height: 48px; width: auto; }
    .card__headline { font-size: 86px; line-height: 0.98; letter-spacing: -0.022em; }
    .card__line { font: 400 23px/1.4 var(--mono); color: var(--ink-soft); }
    .card .lap__label { font-size: 15px; }
    .icon { height: 100vh; display: grid; place-items: center; }
    .icon--paper { background: var(--paper); }
    .icon img { display: block; }`;

  private readonly copy = new Copy(SitePaths.content);

  /** Writes the images into the folder of the static files. Each image is a page next to the served site. */
  async write(): Promise<string[]> {
    const site = await ServedSite.open();
    try {
      const browser = await site.launch();
      const styles = readdirSync(join(site.folder, 'assets')).find((name) => name.endsWith('.css'));
      for (const image of this.images()) {
        writeFileSync(join(site.folder, 'image.html'), SiteImages.page(image.body, `assets/${styles}`));
        await SiteImages.shoot(browser, `${site.url}image.html`, image, join(SitePaths.staticFiles, image.file));
      }
    } finally {
      await site.close();
    }
    return this.images().map((image) => image.file);
  }

  private images(): Image[] {
    const { socialImage } = Document;
    const { touchIcon, smallIcon } = SiteImages;
    return [
      { file: socialImage.file, width: socialImage.width, height: socialImage.height, clear: false, body: this.card() },
      { file: touchIcon.file, width: touchIcon.size, height: touchIcon.size, clear: false, body: SiteImages.icon(touchIcon.mark, 'icon--paper') },
      { file: smallIcon.file, width: smallIcon.size, height: smallIcon.size, clear: true, body: SiteImages.icon(smallIcon.size, '') },
    ];
  }

  /** The social preview: the lockup, the headline of the first screen as built, and its lap with the agent in it. */
  private card(): Html {
    const top = this.copy.load<CardCopy>('top');
    const line = this.copy.load<{ social_line: string }>('site').social_line;
    const figure = new LapFigure(this.copy.load<{ stations: Station[] }>('lap').stations);
    const lockup = readFileSync(SitePaths.lockup, 'utf8');
    return html`<div class="card">
      <div class="card__text">
        <div class="card__lockup">${raw(lockup)}</div>
        <p class="card__headline">${top.headline_stem}<br>${top.headline_terms[0]}</p>
        <p class="card__line">${line}</p>
      </div>
      <div class="lap">${figure.body(figure.svg(''), figure.labels(), AgentHead.render(figure))}</div>
    </div>`;
  }

  private static icon(markSize: number, look: string): Html {
    return html`<div class="icon ${look}"><img src="favicon.svg" width="${markSize}" height="${markSize}" alt=""></div>`;
  }

  private static page(body: Html, styles: string): string {
    return html`<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><link rel="stylesheet" href="${styles}"><style>${raw(SiteImages.cardStyles)}</style></head>
<body style="background: none">${body}</body>
</html>`.text;
  }

  private static async shoot(browser: Browser, address: string, image: Image, file: string): Promise<void> {
    const page = await browser.newPage({ viewport: { width: image.width, height: image.height }, deviceScaleFactor: 1 });
    await page.goto(address, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: file, omitBackground: image.clear });
    await page.close();
  }
}
