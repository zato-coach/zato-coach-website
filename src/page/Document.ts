import { createHash } from 'node:crypto';
import type { AssetPaths, FontNames } from '../build/Assets.ts';
import { html, raw, type Html } from '../build/Html.ts';

/** The names of the button that pauses the motion that starts by itself, and starts it again. */
export interface MotionCopy {
  pause: string;
  play: string;
}

export interface SiteCopy {
  title: string;
  description: string;
  url: string;
  social_image_alt: string;
  repository_label: string;
  home_label: string;
  menu_label: string;
  motion: MotionCopy;
}

export interface DocumentHead {
  title: string;
  description: string;
  /** The file of the page, relative to the site address. Empty for the main page. */
  file: string;
  /** A plain page runs no script and stays out of search engines. The main page is not plain. */
  plain: boolean;
}

/** The HTML document around the body of a page: head, social preview, styles and script. */
export class Document {
  static readonly fontNames: FontNames = { serif: 'newsreader-latin-opsz-normal', mono: ['IBMPlexMono-Regular-Latin1', 'IBMPlexMono-Medium-Latin1'] };
  static readonly socialImage = { file: 'social-preview.png', width: 1200, height: 630 };
  /**
   * The script in the head. The styles of the page with the script start from
   * the class `js`. The class goes again when the script of the page stops
   * with an error before it has started the page (the class `decided`): the
   * page is then the page without the script.
   */
  private static readonly scriptStarts =
    `{const page=document.documentElement.classList;page.add('js');addEventListener('error',()=>page.contains('decided')||page.remove('js'))}`;
  /** What the page does when its script does not load: it is the page without the script. */
  private static readonly scriptFailed = `document.documentElement.classList.remove('js')`;
  /** The colour that a browser gives its frame around the page: `--paper` of `src/styles/tokens.css`. */
  private static readonly themeColor = '#f3f6f4';
  /** What every page may load: files of the site only. A page sends no form and has no base address. */
  private static readonly ownFilesOnly = ["style-src 'self'", "img-src 'self'", "font-src 'self'", "base-uri 'none'", "form-action 'none'"];

  private readonly site: SiteCopy;
  private readonly assets: AssetPaths;
  /** The address of the published site, with a slash at the end. */
  private readonly siteUrl: string;

  constructor(site: SiteCopy, assets: AssetPaths) {
    this.site = site;
    this.assets = assets;
    this.siteUrl = Document.address(site.url);
  }

  /** The address of the site (`url` in site.yaml) with a slash at the end. It stops at an address that is not a full one. */
  static address(url: string): string {
    if (!/^https?:\/\/[^/]/.test(url)) throw new Error(`The address of the site (url in site.yaml) is "${url}". The canonical link, the social preview and llms.txt need a full address that starts with https://.`);
    return url.endsWith('/') ? url : `${url}/`;
  }

  render(head: DocumentHead, body: Html): string {
    const image = Document.socialImage;
    const address = `${this.siteUrl}${head.file}`;
    const page = html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${Document.policy(head.plain)}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${head.title}</title>
<meta name="description" content="${head.description}">
${head.plain ? html`<meta name="robots" content="noindex">` : html`<link rel="canonical" href="${address}">`}
<meta property="og:type" content="website">
<meta property="og:title" content="${head.title}">
<meta property="og:description" content="${head.description}">
<meta property="og:url" content="${address}">
<meta property="og:image" content="${this.siteUrl}${image.file}">
<meta property="og:image:width" content="${image.width}">
<meta property="og:image:height" content="${image.height}">
<meta property="og:image:alt" content="${this.site.social_image_alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="${Document.themeColor}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="icon" href="favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
${this.earlyFonts(head.plain).map((font) => html`<link rel="preload" href="${font}" as="font" type="font/woff2" crossorigin>\n`)}<link rel="stylesheet" href="${this.assets.styles}">
${head.plain ? '' : raw(`<script>${Document.scriptStarts}</script>`)}
</head>
<body>
${body}
${head.plain ? '' : raw(`<script type="module" src="${this.assets.script}" onerror="${Document.scriptFailed}"></script>`)}
</body>
</html>
`;
    return page.text;
  }

  /**
   * The font files that a page loads before its styles ask for them. A font
   * that arrives late changes the height of the text, and a browser that is
   * on its way to a target of the page then stops at another place. A plain
   * page has no target: it loads the font of its text early.
   */
  private earlyFonts(plain: boolean): string[] {
    return plain ? [this.assets.serifFont] : [this.assets.serifFont, ...this.assets.monoFonts];
  }

  /**
   * The content security policy of a page: the browser loads files of the
   * site and nothing else. A plain page runs no script and has no style
   * attribute. Another page runs the script of the site and its two inline
   * scripts, each named by its hash, and its figures have style attributes.
   */
  private static policy(plain: boolean): string {
    const ofTheMainPage = plain
      ? []
      : [`script-src 'self' '${Document.hash(Document.scriptStarts)}'`, `script-src-attr 'unsafe-hashes' '${Document.hash(Document.scriptFailed)}'`, "style-src-attr 'unsafe-inline'"];
    return ["default-src 'none'", ...ofTheMainPage, ...Document.ownFilesOnly].join('; ');
  }

  private static hash(script: string): string {
    return `sha256-${createHash('sha256').update(script).digest('base64')}`;
  }
}
