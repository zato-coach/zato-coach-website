import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { parse } from 'yaml';
import { DemoSnapshot } from '../src/build/DemoSnapshot.ts';
import { SitePaths } from '../src/build/SiteBuilder.ts';
import { StudyRun } from '../src/build/StudyRun.ts';
import { ChartParts } from '../src/page/ChartParts.ts';
import { StudyChart, type StudyCopy } from '../src/page/StudyChart.ts';

const study = 'studies/2601_sample';
const summary = [
  'metric,day_type,n,mean,mean_ci_low,mean_ci_high,diff_vs_easy,diff_ci_low,diff_ci_high',
  'hrv,easy,2,60.5,58,63,,,',
  'hrv,hard,1,52,49.5,54.5,-8.5,-11,-6',
  'rhr,easy,2,47,46,48,,,',
  'rhr,hard,1,47.5,46.5,48.5,0.5,-0.4,1.4',
];
const daily = ['date,day_type,load,hrv,rhr', '2026-01-01,easy,20,61,46', '2026-01-02,hard,90,60,48', '2026-01-03,easy,25,52,47'];
/** A study with two runs. The tables of the last run have other names than those of the first, and the line ends of Windows. */
const files: Record<string, string> = {
  [`${study}/2601_sample.md`]: '# Sample',
  [`${study}/runs/notes.md`]: 'No run.',
  [`${study}/runs/run_260101-070000/output/summary.csv`]: 'metric,day_type,n,mean,mean_ci_low,mean_ci_high,diff_vs_easy,diff_ci_low,diff_ci_high\nhrv,easy,1,1,1,1,,,\n',
  [`${study}/runs/run_260101-070000/data/daily.csv`]: 'date,day_type,hrv\n2026-01-01,easy,1\n',
  [`${study}/runs/run_260103-081500/run_260103-081500.md`]: '# Run',
  [`${study}/runs/run_260103-081500/output/by-type.csv`]: `${summary.join('\r\n')}\r\n`,
  [`${study}/runs/run_260103-081500/data/days.csv`]: `${daily.join('\r\n')}\r\n`,
};
const runOf = (paths: string[]) => new StudyRun(study, paths, (path) => files[path]);

test('the run of a study is the last folder under runs/, and a file under runs/ is no run', () => {
  assert.equal(runOf(Object.keys(files)).folder, `${study}/runs/run_260103-081500`);
  assert.equal(runOf(Object.keys(files).reverse()).folder, `${study}/runs/run_260103-081500`);
  assert.throws(() => runOf([`${study}/2601_sample.md`, `${study}/runs/notes.md`]), /has no run/);
});

test('the tables of a run are found by their columns, with either line end', () => {
  const run = runOf(Object.keys(files));
  assert.equal(run.reference, 'easy');
  assert.deepEqual(run.metrics, [
    {
      id: 'hrv',
      groups: [
        { id: 'easy', days: 2, mean: { value: 60.5, low: 58, high: 63 }, difference: undefined },
        { id: 'hard', days: 1, mean: { value: 52, low: 49.5, high: 54.5 }, difference: { value: -8.5, low: -11, high: -6 } },
      ],
    },
    {
      id: 'rhr',
      groups: [
        { id: 'easy', days: 2, mean: { value: 47, low: 46, high: 48 }, difference: undefined },
        { id: 'hard', days: 1, mean: { value: 47.5, low: 46.5, high: 48.5 }, difference: { value: 0.5, low: -0.4, high: 1.4 } },
      ],
    },
  ]);
  assert.deepEqual(run.days, [
    { date: '2026-01-01', group: 'easy', values: [61, 46] },
    { date: '2026-01-02', group: 'hard', values: [60, 48] },
    { date: '2026-01-03', group: 'easy', values: [52, 47] },
  ]);
});

test('a run without a table of the days is an error that names the columns', () => {
  const paths = Object.keys(files).filter((path) => !path.endsWith('days.csv'));
  assert.throws(() => runOf(paths).days, /no table with the columns date, day_type, hrv, rhr/);
});

test('a run is not read when two of its tables have the columns, when a table has a cell in quotes, or when a cell that it reads is empty', () => {
  const run = `${study}/runs/run_260103-081500`;
  const withFile = (path: string, text: string) => new StudyRun(study, [...Object.keys(files), path], (name) => (name === path ? text : files[name]));
  assert.throws(() => withFile(`${run}/output/again.csv`, summary.join('\n')).metrics, /has 2 tables with the columns metric, day_type/);
  assert.throws(() => withFile(`${run}/data/notes.csv`, 'day,note\n2026-01-01,"easy, short"\n'), /notes\.csv has a cell in quotes/);
  const without = (text: string) => new StudyRun(study, Object.keys(files), (name) => files[name].replace(text, ''));
  assert.throws(() => without('52,49.5').metrics, /no value in the column mean/);
  assert.throws(() => without('-8.5').metrics, /no value in the column diff_vs_easy/);
  assert.throws(() => without('2026-01-02,hard,90,60').days, /no value in the column date/);
});

const demo = DemoSnapshot.load(SitePaths.demo);
const copy: StudyCopy = parse(readFileSync(join(SitePaths.content, 'tools.yaml'), 'utf8')).study;

test('the summary of the study has the mean of the days of each type of day', () => {
  demo.study.metrics.forEach((metric, index) => {
    for (const group of metric.groups) {
      const values = demo.study.days.filter((day) => day.group === group.id).map((day) => day.values[index]);
      assert.equal((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2), group.mean.value.toFixed(2), `${metric.id}, ${group.id}`);
    }
  });
});

test('the chart of the study is not built when the finding of the copy is not the one clear difference of the study', () => {
  assert.doesNotThrow(() => new StudyChart(demo.study, copy));
  const { metric, group } = copy.finding;
  const other = demo.study.metrics.find((candidate) => candidate.id === metric)!.groups.find((candidate) => candidate.difference && candidate.id !== group)!;
  assert.throws(() => new StudyChart(demo.study, { ...copy, finding: { ...copy.finding, group: other.id } }), new RegExp(`The clear differences of the study are: ${metric}, ${group}\\.`));
  const none = structuredClone(demo.study);
  for (const measure of none.metrics) for (const days of measure.groups) if (days.difference) days.difference.high = Math.abs(days.difference.high);
  assert.throws(() => new StudyChart(none, copy), /The clear differences of the study are: none\./);
});

test('the chart of the study is not built when the days are not the days of the summary, or a name is missing in the copy', () => {
  const short = { ...demo.study, days: demo.study.days.slice(1) };
  assert.throws(() => new StudyChart(short, copy), /do not match its summary/);
  const { [copy.finding.group]: _, ...groups } = copy.groups;
  assert.throws(() => new StudyChart(demo.study, { ...copy, groups }), /The copy does not name the days/);
});

test('a signed number has its sign in front, and none when it rounds to zero', () => {
  assert.deepEqual(
    [ChartParts.signed(-7.03, 1), ChartParts.signed(1.53, 1), ChartParts.signed(-0.04, 1), ChartParts.signed(0.28, 2)],
    ['-7.0', '+1.5', '0.0', '+0.28'],
  );
});
