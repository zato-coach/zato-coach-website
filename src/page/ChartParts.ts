import { html, type Html } from '../build/Html.ts';

export interface TipRow {
  value: string;
  label: string;
  /** The series of the row. Its colour keys the row. */
  series?: string;
}

/** Rows of the table of a chart that belong together. With a name, the name stands above them. */
export interface TableGroup {
  name?: string;
  rows: (string | number)[][];
}

/** Markup that the charts share. */
export class ChartParts {
  /**
   * What a mark says when the pointer is on it: a title, then one row per
   * series with the value first. The outer element places it, the inner one
   * is the box.
   */
  static tip(title: string, rows: TipRow[]): Html {
    return html`<span class="tip"><span class="tip__box"><b class="tip__title">${title}</b>${rows.map(
      (row) => html`<span class="tip__row">${row.series ? html`<i class="tip__key" data-series="${row.series}"></i>` : ''}<b>${row.value}</b> ${row.label}</span>`,
    )}</span></span>`;
  }

  /** The class of a mark by its place in the row of marks: the tip of a mark at an edge opens inward. */
  static edge(index: number, count: number): string {
    if (index < count / 4) return ' chart__hit--start';
    return index >= count - count / 4 ? ' chart__hit--end' : '';
  }

  /**
   * The numbers of a chart as a table, behind a label that opens it. In a
   * narrow window the table scrolls sideways in its box: the keyboard gets to
   * the box, and the box has the name of the label.
   */
  static table(label: string, head: string[], groups: TableGroup[]): Html {
    return html`<details class="chart-table">
      <summary>${label}</summary>
      <div class="chart-table__scroll" tabindex="0" role="region" aria-label="${label}"><table>
        <thead><tr>${head.map((cell) => html`<th scope="col">${cell}</th>`)}</tr></thead>
        ${groups.map((group) => ChartParts.tableGroup(group, head.length))}
      </table></div>
    </details>`;
  }

  private static tableGroup(group: TableGroup, columns: number): Html {
    const name = group.name ? html`<tr><th class="chart-table__group" colspan="${columns}" scope="rowgroup">${group.name}</th></tr>` : '';
    const rows = group.rows.map((row) => html`<tr>${row.map((cell, index) => (index ? html`<td>${cell}</td>` : html`<th scope="row">${cell}</th>`))}</tr>`);
    return html`<tbody>${name}${rows}</tbody>`;
  }

  /** A number with its sign in front. A number that rounds to zero has none. */
  static signed(value: number, digits: number): string {
    const rounded = Number(value.toFixed(digits));
    return `${rounded < 0 ? '-' : rounded > 0 ? '+' : ''}${Math.abs(rounded).toFixed(digits)}`;
  }
}
