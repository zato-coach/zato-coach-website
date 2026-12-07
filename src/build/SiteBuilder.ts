import { copyFileSync, cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { Document, type SiteCopy } from '../page/Document.ts';
import { Footer } from '../page/Footer.ts';
import { Header } from '../page/Header.ts';
import { LegalPages } from '../page/LegalPages.ts';
import { Page } from '../page/Page.ts';
import { Assets } from './Assets.ts';
import { Copy } from './Copy.ts';
import { DemoSnapshot } from './DemoSnapshot.ts';
import { LlmsText } from './LlmsText.ts';

/** Where the files of the site are, from the root of the repository. */
export class SitePaths {
  static readonly content = 'content';
  /** The snapshot of the demo workspace. */
  static readonly demo = 'data/demo.json';
  static readonly scriptEntry = 'src/client/main.ts';
  static readonly stylesEntry = 'src/styles/main.css';
  static readonly lockup = 'src/brand/zato-lockup-light.svg';
  static readonly favicon = 'src/brand/favicon.svg';
  /** Files that go to the site as they are. This folder is the root of the site. */
  static readonly staticFiles = 'static';
  /** The built site of `npm run build` and `npm run dev`. */
  static readonly dist = 'dist';
}

export interface BuildOptions {
  minify?: boolean;
  /** The folder of the copy. Without it: the copy of the repository. */
  content?: string;
}

/** Builds the static site: the main page, each legal page that has text, `llms.txt`, and their assets. */
export class SiteBuilder {
  private readonly out: string;
  private readonly options: BuildOptions;

  /** `out` is the folder that gets the site. */
  constructor(out: string, options: BuildOptions = {}) {
    this.out = out;
    this.options = options;
  }

  async build(): Promise<void> {
    const { out } = this;
    const copy = new Copy(this.options.content ?? SitePaths.content);
    SiteBuilder.empty(out);
    const assets = await new Assets(out, this.options.minify ?? true).bundle(SitePaths.scriptEntry, SitePaths.stylesEntry, Document.fontNames);
    SiteBuilder.copyFiles(SitePaths.staticFiles, out);
    cpSync(SitePaths.favicon, join(out, basename(SitePaths.favicon)));

    const site = copy.load<SiteCopy>('site');
    const frame = new Document(site, assets);
    const header = new Header(site, copy.link('repository'), SitePaths.lockup);
    const footer = new Footer(copy);
    const main = new Page(copy, DemoSnapshot.load(SitePaths.demo), frame, header, footer);
    writeFileSync(join(out, 'index.html'), main.render());
    writeFileSync(join(out, 'llms.txt'), new LlmsText(copy, Document.address(site.url)).render());
    for (const page of new LegalPages(copy, frame, header, footer).render()) {
      writeFileSync(join(out, page.file), page.html);
    }
  }

  /** Copies the files of a folder to another folder, each with the folders it is in. */
  static copyFiles(from: string, to: string): void {
    // Not `cpSync` with `recursive`: it fails with EACCES for a folder on the mount of the dev container.
    for (const entry of readdirSync(from, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const folder = join(to, relative(from, entry.parentPath));
      mkdirSync(folder, { recursive: true });
      copyFileSync(join(entry.parentPath, entry.name), join(folder, entry.name));
    }
  }

  /** Removes the files of an earlier build. The folders stay. */
  private static empty(folder: string): void {
    mkdirSync(folder, { recursive: true });
    for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
      if (entry.isFile()) rmSync(join(entry.parentPath, entry.name), { force: true });
    }
  }
}
