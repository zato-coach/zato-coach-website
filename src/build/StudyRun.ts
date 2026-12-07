/** A number with the two ends of its 95 % confidence interval. */
export interface Estimate {
  value: number;
  low: number;
  high: number;
}

/** The days of one type in a study, and what one measure came to after them. */
export interface StudyGroup {
  /** The type of the day, as the tables of the study name it. */
  id: string;
  days: number;
  mean: Estimate;
  /** The mean minus the mean of the reference. The reference has none. */
  difference?: Estimate;
}

export interface StudyMetric {
  /** The column of the measure in the tables of the study. */
  id: string;
  groups: StudyGroup[];
}

export interface StudyDay {
  date: string;
  /** The type of the day. */
  group: string;
  /** What each measure came to, in the order of the measures. */
  values: number[];
}

type Row = Record<string, string>;

/**
 * The last run of a study that compares types of days. The run is the last
 * folder under `runs/` of the study, and a table is the CSV file of the run
 * that has its columns: the names of the folder and of the files can change.
 */
export class StudyRun {
  /** The columns of the table with one row per measure and type of day. */
  private static readonly summaryColumns = { metric: 'metric', group: 'day_type', days: 'n', mean: 'mean', low: 'mean_ci_low', high: 'mean_ci_high', differenceLow: 'diff_ci_low', differenceHigh: 'diff_ci_high' };
  /** The start of the name of the column with the differences. The end of the name is the type of day that the others are compared with. */
  private static readonly differenceStart = 'diff_vs_';
  /** The columns of the table with one row per day. It has one more column per measure. */
  private static readonly dayColumns = { date: 'date', group: 'day_type' };

  /** The folder of the run. */
  readonly folder: string;
  private readonly tables: Row[][];

  /** `files` are the paths of the files of the study, and `read` gives the text of one of them. */
  constructor(study: string, files: string[], read: (path: string) => string) {
    this.folder = StudyRun.last(study, files);
    this.tables = files.filter((path) => path.startsWith(`${this.folder}/`) && path.endsWith('.csv')).map((path) => StudyRun.csv(read(path), path));
  }

  /** The type of day that the others are compared with. */
  get reference(): string {
    return this.differenceColumn.slice(StudyRun.differenceStart.length);
  }

  /** The measures of the study, each with its types of day in the order of the summary. */
  get metrics(): StudyMetric[] {
    const columns = StudyRun.summaryColumns;
    const difference = this.differenceColumn;
    const ids = [...new Set(this.summary.map((row) => row[columns.metric]))];
    return ids.map((id) => ({
      id,
      groups: this.summary
        .filter((row) => row[columns.metric] === id)
        .map((row) => ({
          id: this.cell(row, columns.group),
          days: this.number(row, columns.days),
          mean: this.estimate(row, columns.mean, columns.low, columns.high),
          difference: row[columns.group] === this.reference ? undefined : this.estimate(row, difference, columns.differenceLow, columns.differenceHigh),
        })),
    }));
  }

  get days(): StudyDay[] {
    const { date, group } = StudyRun.dayColumns;
    const metrics = this.metrics.map((metric) => metric.id);
    return this.table([date, group, ...metrics]).map((row) => ({ date: this.cell(row, date), group: this.cell(row, group), values: metrics.map((metric) => this.number(row, metric)) }));
  }

  private get summary(): Row[] {
    return this.table(Object.values(StudyRun.summaryColumns));
  }

  private get differenceColumn(): string {
    const name = Object.keys(this.summary[0]).find((candidate) => candidate.startsWith(StudyRun.differenceStart));
    if (!name) throw new Error(`The summary of the run ${this.folder} has no column "${StudyRun.differenceStart}...".`);
    return name;
  }

  /** The rows of the one table of the run that has these columns. */
  private table(columns: string[]): Row[] {
    const tables = this.tables.filter((rows) => rows.length > 0 && columns.every((name) => name in rows[0]));
    if (tables.length !== 1) throw new Error(`The run ${this.folder} has ${tables.length || 'no'} table${tables.length > 1 ? 's' : ''} with the columns ${columns.join(', ')}.`);
    return tables[0];
  }

  /** What a row has in a column. Each cell that the run reads has a value. */
  private cell(row: Row, column: string): string {
    if (!row[column]) throw new Error(`A row of the run ${this.folder} has no value in the column ${column}.`);
    return row[column];
  }

  private number(row: Row, column: string): number {
    const value = Number(this.cell(row, column));
    if (Number.isNaN(value)) throw new Error(`A row of the run ${this.folder} has no number in the column ${column}: "${row[column]}".`);
    return value;
  }

  private estimate(row: Row, value: string, low: string, high: string): Estimate {
    return { value: this.number(row, value), low: this.number(row, low), high: this.number(row, high) };
  }

  /** The last folder under `runs/` of the study. A run folder has the time of the run in its name. */
  private static last(study: string, files: string[]): string {
    const runs = `${study}/runs/`;
    const folders = files.filter((path) => path.startsWith(runs) && path.indexOf('/', runs.length) > 0).map((path) => path.slice(runs.length).split('/')[0]);
    const last = [...new Set(folders)].sort().pop();
    if (!last) throw new Error(`The study ${study} has no run.`);
    return runs + last;
  }

  /** The rows of a CSV text by the names of the head row. A cell in quotes can hold a comma: the run does not read such a table. */
  private static csv(text: string, path: string): Row[] {
    if (text.includes('"')) throw new Error(`The table ${path} has a cell in quotes.`);
    const [head, ...lines] = text.trim().split(/\r?\n/).map((line) => line.split(','));
    return lines.map((cells) => Object.fromEntries(head.map((name, index) => [name, cells[index] ?? ''])));
  }
}
