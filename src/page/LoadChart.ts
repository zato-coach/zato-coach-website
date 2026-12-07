import { Copy } from '../build/Copy.ts';
import type { DemoDashboard, LoadWeek } from '../build/DemoSnapshot.ts';
import { html, type Html } from '../build/Html.ts';
import { ChartParts } from './ChartParts.ts';
import { Days } from './Days.ts';

type Series = 'run' | 'bike' | 'swim' | 'strength';

export interface DashboardCopy {
  kind: string;
  finding: string;
  source: string;
  series: Record<Series, string>;
  total: string;
  week: string;
}

/**
 * The dashboard as stacked columns: one column per week, one segment per
 * discipline. Run is at the baseline, so its weeks compare directly.
 */
export class LoadChart {
  /** From the baseline up. */
  static readonly series: Series[] = ['run', 'bike', 'swim', 'strength'];
  private static readonly tickStep = 100;
  /** The scale ends a little above the highest week. */
  private static readonly headroom = 1.04;
  private static readonly daysOfWeek = 7;

  private readonly dashboard: DemoDashboard;
  private readonly copy: DashboardCopy;
  private readonly top: number;

  constructor(dashboard: DemoDashboard, copy: DashboardCopy) {
    this.dashboard = dashboard;
    this.copy = copy;
    this.top = Math.max(...dashboard.weeks.map(LoadChart.total)) * LoadChart.headroom;
  }

  /** What the load is and which weeks the chart shows. */
  get source(): string {
    const weeks = this.dashboard.weeks;
    return Copy.fill(this.copy.source, {
      metric: this.dashboard.metric,
      weeks: weeks.length,
      from: Days.short(weeks[0].week),
      to: Days.short(Days.later(weeks[weeks.length - 1].week, LoadChart.daysOfWeek - 1)),
    });
  }

  render(): Html {
    const weeks = this.dashboard.weeks;
    return html`<div class="load" aria-hidden="true" style="--marks:${weeks.length}">
      <ul class="load__legend">${LoadChart.series.map((series) => html`<li><i data-series="${series}"></i>${this.copy.series[series]}</li>`)}</ul>
      <div class="load__plot">
        ${this.ticks().map((tick) => html`<span class="load__tick" style="--at:${LoadChart.share(tick / this.top)}"><b>${tick}</b></span>`)}
        <div class="load__weeks">${weeks.map((week, index) => this.column(week, index, weeks.length))}</div>
        ${this.labels(weeks[weeks.length - 1])}
      </div>
      <ol class="load__days">${weeks.map((week) => html`<li>${Number(week.week.slice(8))}</li>`)}</ol>
      <ol class="load__months">${this.months().map((month) => html`<li style="grid-column:${month.from} / span ${month.span}">${month.name}</li>`)}</ol>
    </div>`;
  }

  table(label: string): Html {
    const head = [Copy.fill(this.copy.week, { date: '' }).trim(), ...LoadChart.series.map((series) => this.copy.series[series]), this.copy.total];
    const rows = this.dashboard.weeks.map((week) => [Days.short(week.week), ...LoadChart.series.map((series) => week[series]), LoadChart.total(week)]);
    return ChartParts.table(label, head, [{ rows }]);
  }

  /** One week: its segments from the baseline up. The whole column is the area that says its numbers. */
  private column(week: LoadWeek, index: number, count: number): Html {
    const shown = LoadChart.series.filter((series) => week[series] > 0);
    const segments = shown.map((series, place) => {
      const end = place === shown.length - 1 ? ' load__segment--end' : '';
      return html`<i class="load__segment${end}" data-series="${series}" style="--v:${LoadChart.share(week[series] / this.top)}"></i>`;
    });
    const rows = [...LoadChart.series]
      .reverse()
      .map((series) => ({ series, value: String(week[series]), label: this.copy.series[series] }));
    const tip = ChartParts.tip(Copy.fill(this.copy.week, { date: Days.short(week.week) }), [...rows, { value: String(LoadChart.total(week)), label: this.copy.total }]);
    return html`<span class="chart__hit load__week${ChartParts.edge(index, count)}" data-hit style="--at:${index}"><span class="load__bar">${segments}</span>${tip}</span>`;
  }

  /** The name of each discipline next to its segment of the last week. */
  private labels(week: LoadWeek): Html {
    let below = 0;
    const labels = LoadChart.series.map((series) => {
      const middle = (below + week[series] / 2) / this.top;
      below += week[series];
      return html`<span class="load__label" style="--at:${LoadChart.share(middle)}">${this.copy.series[series]}</span>`;
    });
    return html`<span class="load__labels">${labels}</span>`;
  }

  private ticks(): number[] {
    const count = Math.floor(this.top / LoadChart.tickStep);
    return Array.from({ length: count + 1 }, (_, index) => index * LoadChart.tickStep);
  }

  /** The months of the weeks: the name of a month stands below its first week and spans its weeks. */
  private months(): { name: string; from: number; span: number }[] {
    const months: { name: string; from: number; span: number }[] = [];
    this.dashboard.weeks.forEach((week, index) => {
      const name = Days.short(week.week).split(' ')[0];
      const last = months[months.length - 1];
      if (last?.name === name) last.span += 1;
      else months.push({ name, from: index + 1, span: 1 });
    });
    return months;
  }

  private static total(week: LoadWeek): number {
    return LoadChart.series.reduce((sum, series) => sum + week[series], 0);
  }

  private static share(value: number): string {
    return (Math.round(value * 10000) / 10000).toString();
  }
}
