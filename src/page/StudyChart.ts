import { Copy } from '../build/Copy.ts';
import type { DemoStudy } from '../build/DemoSnapshot.ts';
import type { Estimate, StudyGroup, StudyMetric } from '../build/StudyRun.ts';
import { html, type Html } from '../build/Html.ts';
import { ChartParts, type TipRow } from './ChartParts.ts';

interface MetricCopy {
  name: string;
  unit: string;
}

export interface StudyCopy {
  kind: string;
  /** The one clear difference of the study in words. `metric` and `group` say which one it is. */
  finding: { metric: string; group: string; text: string };
  /** The names of the measures and of the types of day, by their names in the tables of the study. */
  metrics: Record<string, MetricCopy>;
  groups: Record<string, string>;
  type: string;
  mornings: string;
  reference: string;
  mean: string;
  interval: string;
  range: string;
  difference: string;
  legend: { morning: string; estimate: string; reference: string; difference: string };
}

/** One measure of the study on its scale: one cell per whole value, from the lowest morning to the highest. */
interface Panel {
  metric: StudyMetric;
  /** The place of the measure in the values of a day. */
  index: number;
  min: number;
  cells: number;
  ticks: number[];
  /** The dots of one value that stand side by side. */
  perRow: number;
  reference: StudyGroup;
}

/**
 * The study as dot histograms: one panel per measure, one row per type of
 * day, one dot per morning. Above the dots of a row are the mean of its
 * mornings and the 95 % confidence interval of the mean. The mean of the
 * reference runs through each row of the panel. The dots come in the order
 * of the days.
 */
export class StudyChart {
  private static readonly tickSteps = [1, 2, 5, 10, 20, 50];
  private static readonly mostTicks = 6;
  /** A panel has a title above its rows and an axis below them. */
  private static readonly otherTracks = 2;
  /** The decimals of a number, as the tables of the study have them. */
  private static readonly digits = 2;

  private readonly study: DemoStudy;
  private readonly copy: StudyCopy;
  private readonly panels: Panel[];

  constructor(study: DemoStudy, copy: StudyCopy) {
    this.study = study;
    this.copy = copy;
    this.check();
    this.panels = this.scaled();
  }

  /** The result of the study in one sentence, with the numbers of its one clear difference. */
  get finding(): string {
    const { metric, group, text } = this.copy.finding;
    const difference = this.found(metric, group).difference!;
    const digits = StudyChart.digits;
    return Copy.fill(text, {
      lower: (-difference.value).toFixed(digits),
      low: ChartParts.signed(difference.low, digits),
      high: ChartParts.signed(difference.high, digits),
    });
  }

  render(): Html {
    const { legend } = this.copy;
    const most = Math.max(...this.panels.map((panel) => panel.cells));
    return html`<div class="dots" aria-hidden="true" style="--days:${this.study.days.length};--most:${most}">
      <div class="dots__panels">${this.panels.map((panel) => this.panel(panel))}</div>
      <ul class="dots__legend">
        <li><i class="dots__dot"></i>${legend.morning}</li>
        <li><i class="dots__key dots__key--estimate"></i>${legend.estimate}</li>
        <li><i class="dots__key dots__key--reference"></i>${legend.reference}</li>
        <li>${legend.difference}</li>
      </ul>
    </div>`;
  }

  /** One group of rows per measure, one row per type of day: the mornings, the mean and the difference, each with its interval. */
  table(label: string): Html {
    const { copy } = this;
    const digits = StudyChart.digits;
    const groups = this.study.metrics.map((metric) => ({
      name: `${copy.metrics[metric.id].name}, ${copy.metrics[metric.id].unit}`,
      rows: metric.groups.map((group) => [
        copy.groups[group.id],
        group.days,
        group.mean.value.toFixed(digits),
        this.range(group.mean, digits, false),
        group.difference ? ChartParts.signed(group.difference.value, digits) : copy.reference,
        group.difference ? this.range(group.difference, digits, true) : '',
      ]),
    }));
    return ChartParts.table(label, [copy.type, copy.mornings, copy.mean, copy.interval, copy.difference, copy.interval], groups);
  }

  private panel(panel: Panel): Html {
    const { metric } = panel;
    const words = this.copy.metrics[metric.id];
    const tracks = metric.groups.length + StudyChart.otherTracks;
    return html`<div class="dots__panel" style="--cells:${panel.cells};--per:${panel.perRow};grid-row:span ${tracks}">
      <p class="dots__title">${words.name} <span>${words.unit}</span></p>
      ${metric.groups.map((group) => this.row(panel, group))}
      <ol class="dots__axis">${panel.ticks.map((tick) => html`<li style="--at:${tick - panel.min}">${tick}</li>`)}</ol>
    </div>`;
  }

  /** One type of day: its name, the difference to the reference, and the plot. The pointer on the row gets the numbers. */
  private row(panel: Panel, group: StudyGroup): Html {
    const stacks = this.stacks(panel, group.id);
    const rows = Math.ceil(Math.max(...stacks.map((stack) => stack.days.length)) / panel.perRow);
    const at = (value: number) => (value - panel.min).toFixed(2);
    const { mean } = group;
    return html`<div class="chart__hit dots__row" data-hit style="--marks:1;--at:0">
      <p class="dots__name"><b>${this.copy.groups[group.id]}</b> ${this.differenceLabel(group)}</p>
      <div class="dots__plot" style="--rows:${rows}">
        <span class="dots__reference" style="--at:${at(panel.reference.mean.value)}"></span>
        ${stacks.map((stack) => html`<span class="dots__stack" style="--at:${stack.value - panel.min}">${stack.days.map((day) => html`<i class="dots__dot" style="--i:${day}"></i>`)}</span>`)}
        <span class="dots__interval" style="--from:${at(mean.low)};--to:${at(mean.high)}"></span>
        <span class="dots__mean" style="--at:${at(mean.value)}"></span>
      </div>
      ${ChartParts.tip(`${this.copy.groups[group.id]}: ${this.copy.metrics[panel.metric.id].name}`, this.tipRows(panel.metric, group))}
    </div>`;
  }

  /** The difference to the reference at the end of the name of a row. A difference whose interval does not include zero stands out. */
  private differenceLabel(group: StudyGroup): Html {
    const { difference } = group;
    if (!difference) return html`<span class="dots__difference">${this.copy.reference}</span>`;
    const digits = StudyChart.digits;
    const label = `${ChartParts.signed(difference.value, digits)} (${this.range(difference, digits, true)})`;
    return html`<span class="dots__difference${StudyChart.clear(difference) ? ' dots__difference--clear' : ''}">${label}</span>`;
  }

  private tipRows(metric: StudyMetric, group: StudyGroup): TipRow[] {
    const { copy } = this;
    const digits = StudyChart.digits;
    const withUnit = (value: string) => `${value} ${copy.metrics[metric.id].unit}`;
    const rows: TipRow[] = [
      { value: withUnit(group.mean.value.toFixed(digits)), label: copy.mean },
      { value: this.range(group.mean, digits, false), label: copy.interval },
    ];
    const { difference } = group;
    if (difference) {
      rows.push({ value: withUnit(ChartParts.signed(difference.value, digits)), label: copy.difference });
      rows.push({ value: this.range(difference, digits, true), label: copy.interval });
    }
    return [...rows, { value: String(group.days), label: copy.mornings }];
  }

  /** The mornings of one type of day by their value: for each value the days that have it, as their place in the order of the days. */
  private stacks(panel: Panel, group: string): { value: number; days: number[] }[] {
    const values = Array.from({ length: panel.cells }, (_, cell) => panel.min + cell);
    return values
      .map((value) => ({ value, days: this.study.days.flatMap((day, order) => (day.group === group && StudyChart.cell(day.values[panel.index]) === value ? [order] : [])) }))
      .filter((stack) => stack.days.length);
  }

  /**
   * Each measure on its own scale. The measure with the most cells sets the
   * size of a dot. A measure with fewer cells has more room per cell, and
   * puts as many dots side by side as fit into that room.
   */
  private scaled(): Panel[] {
    const spans = this.study.metrics.map((_, index) => {
      const values = this.study.days.map((day) => StudyChart.cell(day.values[index]));
      const min = Math.min(...values);
      return { min, cells: Math.max(...values) - min + 1 };
    });
    const most = Math.max(...spans.map((span) => span.cells));
    return this.study.metrics.map((metric, index) => {
      const { min, cells } = spans[index];
      return { metric, index, min, cells, ticks: StudyChart.ticks(min, cells), perRow: Math.floor(most / cells), reference: this.found(metric.id, this.study.reference) };
    });
  }

  /** The cell of a value: the nearest whole number. */
  private static cell(value: number): number {
    return Math.round(value);
  }

  /** The values with a label on the axis: the multiples of the smallest step that gives few enough labels. */
  private static ticks(min: number, cells: number): number[] {
    const step = StudyChart.tickSteps.find((candidate) => cells / candidate <= StudyChart.mostTicks) ?? cells;
    return Array.from({ length: cells }, (_, cell) => min + cell).filter((value) => value % step === 0);
  }

  /** True when the interval of a difference does not include zero. */
  private static clear(difference: Estimate): boolean {
    return difference.low > 0 || difference.high < 0;
  }

  private found(metric: string, group: string): StudyGroup {
    const found = this.study.metrics.find((candidate) => candidate.id === metric)?.groups.find((candidate) => candidate.id === group);
    if (!found) throw new Error(`The study has no days "${group}" for "${metric}".`);
    return found;
  }

  private range(estimate: Estimate, digits: number, signed: boolean): string {
    const text = (value: number) => (signed ? ChartParts.signed(value, digits) : value.toFixed(digits));
    return Copy.fill(this.copy.range, { low: text(estimate.low), high: text(estimate.high) });
  }

  /**
   * The copy must name each measure and each type of day. The days of the
   * daily table must be the days of the summary. The reference has no
   * difference, each other type has one. The finding of the copy names the
   * one difference of the study that is clear, and it is a lower value.
   */
  private check(): void {
    const { study, copy } = this;
    for (const metric of study.metrics) {
      if (!copy.metrics[metric.id]) throw new Error(`The copy does not name the measure "${metric.id}" of the study.`);
      for (const group of metric.groups) {
        if (!copy.groups[group.id]) throw new Error(`The copy does not name the days "${group.id}" of the study.`);
        if (study.days.filter((day) => day.group === group.id).length !== group.days) throw new Error(`The days "${group.id}" of the study do not match its summary.`);
        if ((group.id === study.reference) === Boolean(group.difference)) throw new Error(`The days "${group.id}" of the study must have a difference to the reference, and the reference must have none.`);
      }
      if (metric.groups.reduce((sum, group) => sum + group.days, 0) !== study.days.length) throw new Error(`The summary of "${metric.id}" does not have each day of the study.`);
    }
    const clear = study.metrics.flatMap((metric) => metric.groups.filter((group) => group.difference && StudyChart.clear(group.difference)).map((group) => `${metric.id}, ${group.id}`));
    const named = `${copy.finding.metric}, ${copy.finding.group}`;
    if (clear.join('; ') !== named) throw new Error(`The finding of the study in the copy is about "${named}". The clear differences of the study are: ${clear.join('; ') || 'none'}.`);
    if (this.found(copy.finding.metric, copy.finding.group).difference!.value >= 0) throw new Error('The finding of the study in the copy says "lower". The difference of the study is not below zero.');
  }
}
