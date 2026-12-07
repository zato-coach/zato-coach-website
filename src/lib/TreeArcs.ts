/** A curve in the gutter of a folder tree, from the middle of one row to the middle of another. */
export interface Arc {
  from: number;
  to: number;
  /** 1: a link of the open file. 2: a link of a file that the open file links to. */
  hop: number;
}

/**
 * The links of the open file of a folder tree as arcs in the gutter left of
 * its rows: to the files it links to, and from those to the files they link
 * to. An arc ends at the row that shows the file. That is the row of the
 * file, or the row of the closed folder that the file is in.
 */
export class TreeArcs {
  /** Pixels. The styles get it as `--arcs`. */
  static readonly gutter = 64;
  private static readonly dot = { x: 58, radius: 2.5 };
  private static readonly bulge = { least: 12, perRow: 3.6, most: 54 };

  private readonly rowHeight: number;

  constructor(rowHeight: number) {
    this.rowHeight = rowHeight;
  }

  /** The arcs from the open file. `linksOf` gives the files that a file links to, `rowOf` the row that shows a file. */
  static from(open: string, linksOf: (file: string) => string[], rowOf: (file: string) => number): Arc[] {
    const start = rowOf(open);
    const linked = linksOf(open).filter((file) => file !== open);
    const first = [...new Set(linked.map(rowOf))].filter((row) => row !== start);
    const second = linked
      .flatMap((file) => linksOf(file).map((next) => ({ from: rowOf(file), to: rowOf(next), hop: 2 })))
      .filter((arc) => arc.to !== start && arc.to !== arc.from && !first.includes(arc.to));
    return [...first.map((to) => ({ from: start, to, hop: 1 })), ...TreeArcs.once(second)];
  }

  /** The row that shows a row: the row itself, or the outermost closed folder that it is in. */
  static shownRowOf<Row extends { parent?: Row; open?: boolean }>(row: Row): Row {
    let shown = row;
    for (let folder = row.parent; folder; folder = folder.parent) if (!folder.open) shown = folder;
    return shown;
  }

  /** The content of the picture of the arcs: a curve for each arc, and a dot on each row that an arc starts or ends at. */
  markup(arcs: Arc[]): string {
    const ends = new Map<number, number>(arcs.length ? [[arcs[0].from, 0]] : []);
    for (const arc of arcs) if (!ends.has(arc.to)) ends.set(arc.to, arc.hop);
    const { x, radius } = TreeArcs.dot;
    const curves = arcs.map((arc) => `<path class="tree__arc" data-hop="${arc.hop}" pathLength="1" d="${this.curve(arc)}"/>`);
    const dots = [...ends].map(([row, hop]) => `<circle class="tree__end" data-hop="${hop}" cx="${x}" cy="${this.middle(row)}" r="${radius}"/>`);
    return [...curves, ...dots].join('');
  }

  private static once(arcs: Arc[]): Arc[] {
    return arcs.filter((arc, index) => arcs.findIndex((other) => other.from === arc.from && other.to === arc.to) === index);
  }

  /** An arc that spans more rows reaches further into the gutter. */
  private curve(arc: Arc): string {
    const { least, perRow, most } = TreeArcs.bulge;
    const reach = Math.min(most, least + perRow * Math.abs(arc.to - arc.from)) / 0.75;
    const x = TreeArcs.dot.x;
    const out = Math.round((x - reach) * 10) / 10;
    return `M${x} ${this.middle(arc.from)}C${out} ${this.middle(arc.from)} ${out} ${this.middle(arc.to)} ${x} ${this.middle(arc.to)}`;
  }

  private middle(row: number): number {
    return (row + 0.5) * this.rowHeight;
  }
}
