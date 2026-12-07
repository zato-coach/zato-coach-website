import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, firefox, webkit, type Browser, type BrowserType } from 'playwright';
import { DevServer } from './DevServer.ts';
import { SiteBuilder } from './SiteBuilder.ts';

export type Engine = 'chromium' | 'firefox' | 'webkit';

/** A window size at which the tools look at the page. */
export class Viewport {
  static readonly wide = new Viewport(1440, 900);
  private static readonly phone = new Viewport(390, 844);
  /** The sizes of the screenshots. */
  static readonly all = [Viewport.wide, new Viewport(1024, 768), Viewport.phone, new Viewport(360, 740)];
  /** The sizes of the measurement and of the accessibility checks. */
  static readonly main = [Viewport.wide, Viewport.phone];

  readonly width: number;
  readonly height: number;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
  }

  /** The size in a file name: its width. */
  get name(): string {
    return String(this.width);
  }

  /** The size in a line of text. */
  get label(): string {
    return `${this.width} x ${this.height}`;
  }
}

/**
 * The site for the tools that look at it in a browser: built into a temp
 * folder and served on a free port of localhost.
 */
export class ServedSite {
  private static readonly engines: Record<Engine, BrowserType> = { chromium, firefox, webkit };

  /** The folder of the built site. */
  readonly folder: string;
  /** The address of the main page. */
  readonly url: string;
  private readonly server: DevServer;
  private readonly browsers: Browser[] = [];

  private constructor(folder: string, server: DevServer, url: string) {
    this.folder = folder;
    this.server = server;
    this.url = url;
  }

  /** Builds the site and serves it. The folder goes when the process ends. */
  static async open(): Promise<ServedSite> {
    const folder = mkdtempSync(join(tmpdir(), 'zato-site-'));
    process.once('exit', () => rmSync(folder, { recursive: true, force: true }));
    await new SiteBuilder(folder).build();
    const server = new DevServer(folder);
    return new ServedSite(folder, server, await server.listen());
  }

  async launch(engine: Engine = 'chromium'): Promise<Browser> {
    const browser = await ServedSite.engines[engine].launch();
    this.browsers.push(browser);
    return browser;
  }

  /** Closes the browsers and the server. */
  async close(): Promise<void> {
    await Promise.all(this.browsers.map((browser) => browser.close()));
    await this.server.close();
  }
}
