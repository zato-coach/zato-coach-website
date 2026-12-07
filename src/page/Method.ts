import { Copy } from '../build/Copy.ts';
import { DemoSnapshot, type DemoData, type DemoFile } from '../build/DemoSnapshot.ts';
import { html, type Html } from '../build/Html.ts';
import { ContextLayers, type Layer } from './ContextLayers.ts';
import type { Lanes } from './Lanes.ts';
import { Parts } from './Parts.ts';
import { Section, type SectionCopy } from './Section.ts';

/** How a page of the figure is lit: by a layer, as the file of the plugin, or not at all. */
type Look = Layer | 'persona' | 'disk';

interface LayerCopy {
  state: Layer;
  name: string;
  count: string;
  line: string;
}

interface SourceCopy {
  name: string;
  note: string;
}

export interface MethodCopy extends SectionCopy {
  headline: string;
  lead: string;
  persona: string;
  sources: { plugin: SourceCopy; workspace: SourceCopy };
  layers: LayerCopy[];
  ground: { name: string; line: string }[];
  alt: { persona: string; context: string; rest: string };
}

/**
 * The section "Under the hood": what the coach loads, as a pyramid. The tip
 * is the file of the plugin. Below it are the files of the demo workspace,
 * one page each: `context/`, then every other folder. A page that is lit is
 * loaded. Each layer stands next to the tiers that it loads and is one state
 * of the figure.
 */
export class Method extends Section<MethodCopy> {
  /** A path with more parts than this is a page inside the folder of another document. */
  private static readonly documentDepth = 4;
  /** The shares of the travel distance between which each state draws. The first one draws while the stage comes in. */
  private static readonly states = {
    plugin: { name: 'plugin', from: -0.3, to: -0.02 },
    always: { name: 'always', from: 0.08, to: 0.24 },
    start: { name: 'start', from: 0.32, to: 0.6 },
    need: { name: 'need', from: 0.68, to: 0.82 },
    ground: { name: 'ground', from: 0.88, to: 0.98 },
  };
  /** The pages that show how a layer lights a page, in front of its name. */
  private static readonly keys: Record<Layer, Look[]> = { always: ['always'], start: ['start'], need: ['disk', 'need'] };

  private readonly demo: DemoData;
  private readonly layers: ContextLayers;
  /** The files in the order of the figure: by folder, and each document in front of the pages that belong to it. */
  private readonly files: DemoFile[];
  /** The files of the digest in that order. A page of the figure has its number among them. */
  private readonly inDigest: DemoFile[];

  constructor(words: Copy, demo: DemoData, lanes: Lanes) {
    super('method', words, lanes);
    this.demo = demo;
    this.layers = new ContextLayers(demo.files, demo.study.id);
    this.files = Method.inOrder(demo.files);
    this.inDigest = this.files.filter((file) => this.layers.layerOf(file) === 'start');
  }

  render(): Html {
    const copy = this.copy;
    const [always, start, need] = copy.layers;
    return html`<section class="method" id="${this.id}" data-tone="dark" data-scroll-stage>
      <div data-travel>
        <div class="method__stage" data-stage>
          ${this.head(copy)}
          <div class="pyramid" style="--count:${this.layers.count('start')}">
            ${this.layer(always, this.layers.count('always') + 1)}
            ${this.tip()}
            ${this.context()}
            ${this.base()}
            ${this.layer(start, this.layers.count('start'))}
            ${this.layer(need, this.layers.onDisk)}
            ${this.ground()}
          </div>
        </div>
      </div>
    </section>`;
  }

  /** The tip: the coach persona. It comes from the plugin. */
  private tip(): Html {
    const { persona, sources, alt } = this.copy;
    return html`<div class="tier tier--tip">
      <div class="tier__from" ${Parts.state(Method.states.plugin)}>${Method.source(sources.plugin)}</div>
      <div class="tier__box" role="img" aria-label="${Copy.described(alt.persona)}">
        <div class="tier__group">
          <p class="tier__name">${persona}</p>
          <div class="tier__docs">${Method.page('persona', 0, persona)}</div>
        </div>
      </div>
    </div>`;
  }

  /** The files that are part of every session. With them the workspace starts: it holds every tier from here on. */
  private context(): Html {
    const files = this.files.filter((file) => ContextLayers.isAlwaysLoaded(file));
    const workspace = this.copy.sources.workspace;
    return html`<div class="tier tier--context">
      <div class="tier__from tier__from--workspace">${Method.source({ name: workspace.name, note: this.filled(workspace.note) })}</div>
      <div class="tier__box" role="img" aria-label="${this.filled(Copy.described(this.copy.alt.context))}">
        ${this.group(files[0].path.split('/')[0], files)}
      </div>
    </div>`;
  }

  /** Every other file of the workspace, by folder. */
  private base(): Html {
    const files = this.files.filter((file) => !ContextLayers.isAlwaysLoaded(file));
    const folders = DemoSnapshot.folders.filter((folder) => files.some((file) => file.path.startsWith(`${folder}/`)));
    return html`<div class="tier tier--base">
      <div class="tier__box" role="img" aria-label="${this.filled(Copy.described(this.copy.alt.rest))}">
        ${folders.map((folder) => this.group(folder, files.filter((file) => file.path.startsWith(`${folder}/`))))}
      </div>
    </div>`;
  }

  /** Where the files of a tier come from, with the way from there to the tier. */
  private static source(source: SourceCopy): Html {
    return html`<span class="tier__way" aria-hidden="true"></span>
      <div class="source">
        <p class="source__name label">${source.name}</p>
        <p class="source__note">${source.note}</p>
      </div>`;
  }

  private group(folder: string, files: DemoFile[]): Html {
    return html`<div class="tier__group">
      <p class="tier__name">${folder}/</p>
      <div class="tier__docs">${files.map((file) => Method.page(this.layers.layerOf(file) ?? 'disk', this.inDigest.indexOf(file), file.path))}</div>
    </div>`;
  }

  /** The page of a file. A page that belongs to another document, like the document of a dossier, is shorter. */
  private static page(look: Look, index: number, path: string): Html {
    return Method.doc(look, html` style="--i:${index}" title="${path}"`, path.split('/').length > Method.documentDepth);
  }

  /** One page: a frontmatter block at the top and the text below. */
  private static doc(look: Look, attributes: Html | string = '', part = false): Html {
    return html`<span class="doc${part ? ' doc--part' : ''}" data-layer="${look}"${attributes}><span class="doc__top"></span><span class="doc__text"></span></span>`;
  }

  /** A layer: how it lights a page, its name, how many files it loads, and what they are. */
  private layer(layer: LayerCopy, files: number): Html {
    const keys = Method.keys[layer.state].map((look) => Method.doc(look));
    return html`<div class="layer layer--${layer.state}" ${Parts.state(Method.states[layer.state])}>
      <p class="layer__name label"><span class="layer__key" aria-hidden="true">${keys}</span>${layer.name}</p>
      <p class="layer__count"><span class="layer__number">${files}</span> ${layer.count}</p>
      <p class="layer__line">${this.words.text(layer.line)}</p>
    </div>`;
  }

  /** What the pyramid stands on: the rules of the workspace. */
  private ground(): Html {
    return html`<ul class="ground" ${Parts.state(Method.states.ground)}>
      ${this.copy.ground.map((note) => html`<li class="ground__note"><b class="label">${note.name}</b> ${this.words.text(note.line)}</li>`)}
    </ul>`;
  }

  private static inOrder(files: DemoFile[]): DemoFile[] {
    const key = (file: DemoFile) => {
      const parts = file.path.split('/');
      return [DemoSnapshot.folders.indexOf(parts[0]), ...parts.slice(1, Method.documentDepth - 1), parts.length > Method.documentDepth ? 1 : 0, file.path].join('/');
    };
    return [...files].sort((a, b) => key(a).localeCompare(key(b)));
  }

  private filled(text: string): string {
    return Copy.fill(text, {
      files: this.demo.files.length,
      context: this.layers.count('always'),
      start: this.layers.count('start'),
      rest: this.layers.onDisk,
    });
  }
}
