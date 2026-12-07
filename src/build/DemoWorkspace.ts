import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { parse } from 'yaml';
import { DemoSnapshot, type DemoDashboard, type DemoData, type DemoFile, type DemoMonthReview, type DemoReview, type DemoSeason, type DemoStudy, type DemoTool, type LoadWeek, type Turn } from './DemoSnapshot.ts';
import { StudyRun } from './StudyRun.ts';
import { Wikilink } from './Wikilink.ts';

/**
 * A checkout of the demo workspace. `take` reads what the page shows of it,
 * and `write` keeps that as the snapshot: one JSON file.
 */
export class DemoWorkspace {
  private static readonly focus = 'context/current-focus.md';
  private static readonly review = 'coaching-sessions/2026/261119-review-session-bike-threshold/261119-review-session-bike-threshold.md';
  private static readonly monthReview = 'coaching-sessions/2026/261116-review-month-rebuild/261116-review-month-rebuild.md';
  private static readonly study = 'studies/2612_hard-days-hrv-rhr';
  /** The session that asked for the study, and how the line of the user starts that asks. */
  private static readonly studySession = 'coaching-sessions/2026/261203-consultation-hrv-hard-days/261203-consultation-hrv-hard-days.md';
  private static readonly studyPrompt = 'Do my hard days show';
  private static readonly dashboardData = 'dashboards/weekly-load/data/weekly-load.json';
  private static readonly toolCommand = ['uv', 'run', 'toolbox/swim-splitter/scripts/split.py', 'toolbox/swim-splitter/tests/fixtures/pool-swim.json'];

  private static readonly pins = 'pins/';
  /** The folder of what the user provides. A Markdown file in one of its folders is a record, and each other file there is an original. */
  private static readonly provided = 'records';
  private static readonly frontmatterBlock = /^---\n([\s\S]*?)\n---\n/;
  private static readonly day = /^\d{4}-\d{2}-\d{2}$/;
  /** The mode that git gives a symbolic link. */
  private static readonly linkMode = '120000';

  private readonly workspace: string;

  constructor(workspace: string) {
    this.workspace = workspace;
  }

  /**
   * The files that a record keeps: one file of its name next to it, or the
   * files of the folder of its name. `files` are the files of the workspace.
   * The paths start at the folder of the record.
   */
  static originalsOf(record: string, files: string[]): string[] {
    const folder = dirname(record);
    const name = basename(record, extname(record));
    const isNextToIt = (path: string) => dirname(path) === folder && basename(path, extname(path)) === name;
    return files
      .filter((path) => path !== record && (isNextToIt(path) || path.startsWith(`${folder}/${name}/`)))
      .map((path) => path.slice(folder.length + 1));
  }

  /** The items of a folder: the files and folders directly in it, without dotfiles. `files` are the files of the workspace. */
  static itemsOf(folder: string, files: string[]): string[] {
    const names = files.filter((path) => path.startsWith(`${folder}/`)).map((path) => path.slice(folder.length + 1).split('/')[0]);
    return [...new Set(names)].filter((name) => !name.startsWith('.'));
  }

  /**
   * Every Markdown file in the folders of a workspace, folder by folder.
   * `files` are the files of the workspace, and `read` gives the text of one
   * of them.
   */
  static markdown(files: string[], read: (path: string) => string): DemoFile[] {
    const paths = DemoSnapshot.folders.flatMap((folder) => files.filter((path) => path.startsWith(`${folder}/`) && path.endsWith('.md')).sort());
    const ids = new Set(paths.map((path) => basename(path, '.md')));
    const provided = files.filter((path) => path.startsWith(`${DemoWorkspace.provided}/`)).sort();
    return paths.map((path) => ({ ...DemoWorkspace.describe(path, read(path), ids), ...DemoWorkspace.originals(path, provided) }));
  }

  /**
   * What the snapshot keeps of the data file of the dashboard: the name of its
   * measure, and of each week its first day and the load of each sport.
   */
  static weeklyLoad(text: string, path: string): Pick<DemoDashboard, 'metric' | 'weeks'> {
    const data = JSON.parse(text) as { metric?: unknown; weeks?: unknown };
    if (typeof data.metric !== 'string' || !data.metric) throw new Error(`The dashboard data ${path} does not name its measure (metric).`);
    if (!Array.isArray(data.weeks) || !data.weeks.length) throw new Error(`The dashboard data ${path} has no weeks (weeks).`);
    return { metric: data.metric, weeks: data.weeks.map((row, index) => DemoWorkspace.loadWeek(row ?? {}, `Week ${index + 1} of the dashboard data ${path}`)) };
  }

  /** The actions of a session document that are done. */
  static actions(text: string): string[] {
    return [...DemoWorkspace.section(text, 'Actions Taken').matchAll(/^- \[x\] ([\s\S]*?)(?=\n- |\n\n|(?![\s\S]))/gm)].map((match) => DemoWorkspace.flat(match[1]));
  }

  write(file: string): DemoData {
    const data = this.take();
    writeFileSync(file, `${JSON.stringify(data, null, 1)}\n`);
    return data;
  }

  take(): DemoData {
    this.requireCommitted();
    const tracked = this.files(...DemoSnapshot.folders, DemoSnapshot.inbox);
    const read = (path: string) => this.read(path);
    return {
      source: this.source(),
      files: DemoWorkspace.markdown(tracked, read),
      inbox: DemoWorkspace.itemsOf(DemoSnapshot.inbox, tracked).length,
      season: this.season(),
      review: this.review(),
      monthReview: this.monthReview(),
      study: this.study(new StudyRun(DemoWorkspace.study, tracked, read)),
      dashboard: this.dashboard(),
      tool: this.tool(),
    };
  }

  private source(): DemoData['source'] {
    return { commit: this.git('rev-parse', 'HEAD'), date: this.git('log', '-1', '--format=%cs') };
  }

  /** The snapshot names one commit, so the folders must be as that commit has them. */
  private requireCommitted(): void {
    const changed = this.git('status', '--porcelain', '--', ...DemoSnapshot.folders, DemoSnapshot.inbox);
    if (changed) throw new Error(`The demo workspace has changes that are not committed:\n${changed}`);
  }

  private git(...args: string[]): string {
    return execFileSync('git', ['-C', this.workspace, ...args], { encoding: 'utf8' }).trim();
  }

  /** The files of folders that git tracks. A symbolic link is not a file of the workspace. */
  private files(...folders: string[]): string[] {
    const entries = this.git('ls-files', '-s', '-z', '--', ...folders).split('\0').filter(Boolean);
    return entries.filter((entry) => !entry.startsWith(DemoWorkspace.linkMode)).map((entry) => entry.slice(entry.indexOf('\t') + 1));
  }

  /** The season of the focus file: its A race, and its blocks as "Block 1, first day → last day: name". One block ends with "(current)". */
  private season(): DemoSeason {
    const text = DemoWorkspace.section(this.read(DemoWorkspace.focus), 'Season');
    const race = DemoWorkspace.found(text.match(/^\s*- A: (.+), ([\d-]{10})$/m), 'the A race of the season');
    const blocks = [...text.matchAll(/^\s*- Block \d+, ([\d-]{10}) → ([\d-]{10}): (\w+).*?( \(current\))?$/gm)];
    const current = blocks.filter((block) => block[4]);
    if (current.length !== 1) throw new Error('The demo workspace does not mark one block of the season as the current one.');
    return { from: blocks[0][1], race: { name: race[1], day: race[2] }, block: { name: current[0][3], from: current[0][1], to: current[0][2] } };
  }

  private review(): DemoReview {
    const text = this.read(DemoWorkspace.review);
    const front = DemoWorkspace.frontmatter(text, DemoWorkspace.review);
    const context = DemoWorkspace.section(text, 'Context');
    const analysis = DemoWorkspace.section(text, 'Analysis');
    const discussion = DemoWorkspace.turns(text);
    const [warmUp, repeats, minutes, low, high, rest] = DemoWorkspace.numbers(context, /(\d+) min easy, (\d+) x (\d+) min at (\d+) to (\d+) W with (\d+) min easy between/, 'the planned intervals');
    const totals = DemoWorkspace.numbers(analysis, /(\d+) min, average \d+ W, NP \d+ W, IF [\d.]+, load (\d+)/, 'the totals of the ride');
    const coach = discussion.filter((turn) => turn.speaker === 'Coach').map((turn) => turn.text).join(' ');
    const intervals = [...analysis.matchAll(/^\|\s*\d+\s*\|\s*(\d+) W\s*\|[^|]*\|\s*(\d+)\s*\|/gm)].map((row) => ({ power: Number(row[1]), heartRate: Number(row[2]) }));
    if (intervals.length !== repeats) throw new Error('The demo workspace does not have one row for each planned interval of the ride.');
    const actions = DemoWorkspace.actions(text);
    return {
      id: basename(DemoWorkspace.review, '.md'),
      date: DemoWorkspace.found(DemoWorkspace.text(front.date), 'the date of the review'),
      rideDay: DemoWorkspace.found(DemoWorkspace.text(front.summary)?.match(/^Review of the ([A-Z][a-z]{2} [A-Z][a-z]{2} \d+) /), 'the day of the ride at the start of the summary of the review')[1],
      minutes: totals[0],
      load: totals[1],
      plan: { warmUp, repeats, minutes, rest, low, high },
      intervals,
      nextStart: DemoWorkspace.numbers(coach, /start each interval at (\d+) W/, 'the start of the next ride')[0],
      next: DemoWorkspace.nextRide(actions),
      discussion,
      actions,
    };
  }

  /** One action changes the workout of a day on the platform, and one sets the workout of a week in the plan. Both name the same workout. */
  private static nextRide(actions: string[]): DemoReview['next'] {
    const text = actions.join('\n');
    const changed = DemoWorkspace.found(text.match(/^([A-Z][a-z]{2} \d+) workout changed to (.+) and pushed to /m), 'the action that changes the next workout on the platform');
    const planned = DemoWorkspace.found(text.match(/: week (\d+) set to (.+?);/), 'the action that sets the next workout in the plan');
    if (planned[2] !== changed[2]) throw new Error('The demo workspace does not set the same workout in the plan and on the platform.');
    return { day: changed[1], week: Number(planned[1]), workout: changed[2] };
  }

  private monthReview(): DemoMonthReview {
    const text = this.read(DemoWorkspace.monthReview);
    const pushed = DemoWorkspace.found(DemoWorkspace.actions(text).join('\n').match(/^Weeks (\d+)-(\d+) pushed to (.+)\.$/m), 'the weeks that the month review pushed');
    return {
      date: DemoWorkspace.found(DemoWorkspace.text(DemoWorkspace.frontmatter(text, DemoWorkspace.monthReview).date), 'the date of the month review'),
      pushed: { firstWeek: Number(pushed[1]), lastWeek: Number(pushed[2]), platform: pushed[3] },
    };
  }

  /** The study of the page: its last run, and the prompt that asked for it. */
  private study(run: StudyRun): DemoStudy {
    return {
      id: basename(DemoWorkspace.study),
      prompt: this.prompt(DemoWorkspace.studySession, DemoWorkspace.studyPrompt),
      reference: run.reference,
      metrics: run.metrics,
      days: run.days,
    };
  }

  private dashboard(): DemoDashboard {
    return {
      id: basename(join(DemoWorkspace.dashboardData, '../..')),
      prompt: this.prompt(DemoWorkspace.monthReview, 'Build me a dashboard'),
      ...DemoWorkspace.weeklyLoad(this.read(DemoWorkspace.dashboardData), DemoWorkspace.dashboardData),
    };
  }

  private static loadWeek(row: Record<string, unknown>, week: string): LoadWeek {
    const load = (sport: string): number => {
      const value = row[sport];
      if (typeof value !== 'number') throw new Error(`${week} has no number for ${sport}: ${JSON.stringify(value)}`);
      return value;
    };
    if (typeof row.week !== 'string' || !DemoWorkspace.day.test(row.week)) throw new Error(`${week} does not name its first day (week): ${JSON.stringify(row.week)}`);
    return { week: row.week, swim: load('swim'), bike: load('bike'), run: load('run'), strength: load('strength') };
  }

  /**
   * Runs the tool of the demo workspace on its sample swim and reads the table
   * that it prints: a head line, then one line for each segment.
   */
  private tool(): DemoTool {
    const [command, ...args] = DemoWorkspace.toolCommand;
    const output = execFileSync(command, args, { cwd: this.workspace, encoding: 'utf8', env: DemoWorkspace.toolEnvironment() });
    const [head, ...rows] = output.trim().split('\n');
    if (!head.trim().startsWith('#') || !rows.length) throw new Error(`The swim splitter did not print a head line and its segments:\n${output}`);
    return {
      id: basename(join(DemoWorkspace.toolCommand[2], '../..')),
      prompt: this.prompt(DemoWorkspace.monthReview, 'Make me a small tool'),
      segments: rows.map((row) => {
        const cells = DemoWorkspace.found(row.match(/^\s*\d+\s+(\d+)m\s+(\d+:\d+)\s+(\d+:\d+)\s*$/), `a swim segment in the line "${row}" of the swim splitter`);
        return { distance: Number(cells[1]), time: cells[2], pace: cells[3] };
      }),
    };
  }

  /** The tool is code of the workspace. It gets what `uv` needs of the environment, and no more. */
  private static toolEnvironment(): NodeJS.ProcessEnv {
    const kept = Object.entries(process.env).filter(([name]) => name === 'PATH' || name === 'HOME' || name.startsWith('UV_'));
    return { ...Object.fromEntries(kept), PYTHONDONTWRITEBYTECODE: '1' };
  }

  /** The first line of the user in a session document that starts with `start`. */
  private prompt(sessionPath: string, start: string): string {
    const turn = DemoWorkspace.turns(this.read(sessionPath)).find((candidate) => candidate.speaker === 'User' && candidate.text.startsWith(start));
    return DemoWorkspace.found(turn, `a line of the user that starts with "${start}" in ${sessionPath}`).text;
  }

  private read(path: string): string {
    return readFileSync(join(this.workspace, path), 'utf8');
  }

  /** What the snapshot keeps of a Markdown file. A link to the file itself, or to a name that no file has, is no link. */
  private static describe(path: string, text: string, ids: Set<string>): DemoFile {
    const id = basename(path, '.md');
    const front = DemoWorkspace.frontmatter(text, path);
    const links = Wikilink.all(text).map((link) => link.file).filter((target) => ids.has(target) && target !== id);
    return {
      id,
      path,
      title: DemoWorkspace.text(front.title) ?? DemoWorkspace.heading(text),
      status: DemoWorkspace.text(front.status),
      summary: DemoWorkspace.text(front.summary),
      links: [...new Set(links)],
      front: text.match(DemoWorkspace.frontmatterBlock)?.[1],
      sections: [...text.matchAll(/^## (.+)$/gm)].map((match) => match[1]),
      body: path.startsWith(DemoWorkspace.pins) ? text.replace(DemoWorkspace.frontmatterBlock, '').trim() : undefined,
    };
  }

  /**
   * The originals of a Markdown file, when it is a record that keeps a file.
   * A record is directly in a folder of `records/`. A Markdown file that keeps
   * a file at another depth is an error: the page would not show the file.
   */
  private static originals(path: string, provided: string[]): Pick<DemoFile, 'originals'> {
    const folders = path.split('/');
    if (folders[0] !== DemoWorkspace.provided) return {};
    const originals = DemoWorkspace.originalsOf(path, provided);
    if (originals.length && folders.length !== 3) throw new Error(`${path} keeps ${originals.join(', ')}, and it is not directly in a folder of ${DemoWorkspace.provided}/. A record is ${DemoWorkspace.provided}/<folder>/<record>.md.`);
    return originals.length ? { originals } : {};
  }

  /** The first heading. The primary document of a dossier starts with its table of contents: that is no title. */
  private static heading(text: string): string | undefined {
    const heading = text.match(/^# (.+)$/m)?.[1];
    return heading === 'Contents' ? undefined : heading;
  }

  /**
   * The frontmatter of a file. A file that starts with the fence of a
   * frontmatter must have one that the page can read: YAML keys with their
   * values.
   */
  private static frontmatter(text: string, path: string): Record<string, unknown> {
    const block = text.match(DemoWorkspace.frontmatterBlock);
    if (!block && text.startsWith('---')) throw new Error(`The frontmatter of ${path} has no end, or the file does not have the line ends of Unix.`);
    if (!block) return {};
    const front = DemoWorkspace.yaml(block[1], path);
    if (typeof front !== 'object' || front === null || Array.isArray(front)) throw new Error(`The frontmatter of ${path} is empty, or it is not a list of keys with their values.`);
    return front as Record<string, unknown>;
  }

  private static yaml(text: string, path: string): unknown {
    try {
      return parse(text);
    } catch (error) {
      throw new Error(`The frontmatter of ${path} is no valid YAML: ${(error as Error).message}`, { cause: error });
    }
  }

  /** The text under a second-level heading: up to the next heading of that level, a comment, a code block, or the end of the file. */
  private static section(text: string, heading: string): string {
    const match = text.match(new RegExp(`^## ${heading}\\n([\\s\\S]*?)(?=^## |^<!-- |^\`\`\`|(?![\\s\\S]))`, 'm'));
    return DemoWorkspace.found(match, `the section "${heading}"`)[1].trim();
  }

  /** The discussion notes of a session document as turns: each item of the list is "[day] speaker: text". */
  private static turns(text: string): Turn[] {
    const notes = DemoWorkspace.section(text, 'Discussion Notes');
    const turns = [...notes.matchAll(/^- \[[\d-]+\] (\w+): ([\s\S]*?)(?=\n- \[|(?![\s\S]))/gm)].map((match) => ({
      speaker: match[1],
      text: DemoWorkspace.flat(match[2]),
    }));
    if (turns.length !== notes.split('\n').filter((line) => line.startsWith('- ')).length) throw new Error('The demo workspace has a discussion note that is not "- [day] speaker: text".');
    return turns;
  }

  private static numbers(text: string, pattern: RegExp, what: string): number[] {
    return DemoWorkspace.found(DemoWorkspace.flat(text).match(pattern), what).slice(1).map(Number);
  }

  private static found<T>(value: T | null | undefined, what: string): T {
    if (value === null || value === undefined) throw new Error(`The demo workspace does not have ${what}.`);
    return value;
  }

  private static flat(text: string): string {
    return text.replace(/\s+/g, ' ').trim();
  }

  private static text(value: unknown): string | undefined {
    if (value === null || value === undefined) return undefined;
    return DemoWorkspace.flat(String(value));
  }
}
