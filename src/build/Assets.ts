import { build } from 'esbuild';
import { basename } from 'node:path';

/** The names of the font files of the site, without the ending: the font of the text, and the weights of the mono font. */
export interface FontNames {
  serif: string;
  mono: string[];
}

export interface AssetPaths {
  script: string;
  styles: string;
  serifFont: string;
  monoFonts: string[];
}

/** Bundles the client script, the styles and the fonts into the assets folder. */
export class Assets {
  private readonly outFolder: string;
  private readonly minify: boolean;

  constructor(outFolder: string, minify: boolean) {
    this.outFolder = outFolder;
    this.minify = minify;
  }

  async bundle(scriptEntry: string, stylesEntry: string, fonts: FontNames): Promise<AssetPaths> {
    const result = await build({
      entryPoints: [scriptEntry, stylesEntry],
      outdir: `${this.outFolder}/assets`,
      bundle: true,
      minify: this.minify,
      format: 'esm',
      target: ['es2022'],
      entryNames: '[name]-[hash]',
      assetNames: '[name]-[hash]',
      loader: { '.woff2': 'file' },
      metafile: true,
      logLevel: 'warning',
    });
    const outputs = Object.keys(result.metafile.outputs).map((path) => `assets/${basename(path)}`);
    const font = (name: string) => Assets.find(outputs, new RegExp(`^assets/${name}-.*\\.woff2$`));
    return {
      script: Assets.find(outputs, /\.js$/),
      styles: Assets.find(outputs, /\.css$/),
      serifFont: font(fonts.serif),
      monoFonts: fonts.mono.map(font),
    };
  }

  private static find(outputs: string[], pattern: RegExp): string {
    const match = outputs.find((path) => pattern.test(path));
    if (!match) throw new Error(`Build output is missing a file for ${pattern}`);
    return match;
  }
}
