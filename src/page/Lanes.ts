import type { Copy } from '../build/Copy.ts';
import { html, type Html } from '../build/Html.ts';

export interface LaneCopy {
  id: string;
  name: string;
  line: string;
}

export interface LaneGroup {
  state: string;
  from: string;
  lanes: LaneCopy[];
}

/** One lane as a section shows it: its name is the kicker, its glyph stands in front. */
export interface LaneMark {
  name: string;
  glyph: Html;
}

/**
 * The lanes of the section "What a coach is": what a coach needs, one lane
 * each. The sections that follow carry the name and the glyph of their lane.
 */
export class Lanes {
  private static readonly glyph = { width: 15, lineGap: 2.5, top: 1 };
  private static readonly copyFile = 'coach';

  readonly groups: LaneGroup[];
  private readonly all: LaneCopy[];

  constructor(words: Copy) {
    this.groups = words.load<{ groups: LaneGroup[] }>(Lanes.copyFile).groups;
    this.all = words.within(Lanes.copyFile, () => this.groups.flatMap((group) => [...group.lanes]));
  }

  mark(id: string): LaneMark {
    const lane = this.all.find((candidate) => candidate.id === id);
    if (!lane) throw new Error(`content/coach.yaml has no lane "${id}".`);
    return { name: lane.name, glyph: this.glyph(id) };
  }

  /** All lanes as short lines, with the line of one lane lit. */
  glyph(id: string): Html {
    const { width, lineGap, top } = Lanes.glyph;
    const y = (index: number) => top + index * lineGap;
    const lines = this.all.map((lane, index) => ({ lit: lane.id === id, d: `M0 ${y(index)}H${width}` }));
    const rest = lines.filter((line) => !line.lit).map((line) => line.d).join('');
    const lit = lines.filter((line) => line.lit).map((line) => line.d).join('');
    return html`<svg class="lane-glyph" viewBox="0 0 ${width} ${y(this.all.length - 1) + top}" aria-hidden="true"><path class="lane-glyph__rest" d="${rest}"/><path class="lane-glyph__lit" d="${lit}"/></svg>`;
  }
}
