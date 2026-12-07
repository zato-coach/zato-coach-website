import { readFileSync } from 'node:fs';
import type { StudyDay, StudyMetric } from './StudyRun.ts';

/** A Markdown file of the workspace. */
export interface DemoFile {
  /** The file name without `.md`. Wikilinks point at it. */
  id: string;
  /** The path of the file in the workspace. */
  path: string;
  title?: string;
  status?: string;
  summary?: string;
  /** The ids of the files that this file links to, in their order. */
  links: string[];
  /** The frontmatter, as the file has it. */
  front?: string;
  /** The second-level headings. */
  sections: string[];
  /** The text of a pin, with its line breaks. */
  body?: string;
  /** A record of `records/`: the files that it keeps, from its folder. They are the originals of what the record transcribes. */
  originals?: string[];
}

export interface Turn {
  speaker: string;
  text: string;
}

export interface Interval {
  power: number;
  heartRate: number;
}

export interface DemoReview {
  id: string;
  /** The day of the session, as its frontmatter has it. */
  date: string;
  /** The day of the ride, as the session document writes it. */
  rideDay: string;
  minutes: number;
  load: number;
  /** Easy minutes, then `repeats` intervals of `minutes` each between `low` and `high` watts, with `rest` easy minutes between two of them. */
  plan: { warmUp: number; repeats: number; minutes: number; rest: number; low: number; high: number };
  /** What each interval of the ride came to, in the order of the ride. */
  intervals: Interval[];
  nextStart: number;
  /** The next ride as the actions of the review change it: its day, its week of the block, and the workout in the words of the actions. */
  next: { day: string; week: number; workout: string };
  discussion: Turn[];
  actions: string[];
}

/** The season of the athlete, as the focus file of the workspace has it. */
export interface DemoSeason {
  /** The day on which the first block starts. */
  from: string;
  /** The A race. */
  race: { name: string; day: string };
  /** The block that the file marks as the current one, with its first and its last day. */
  block: { name: string; from: string; to: string };
}

/** The month review in front of the ride: it pushed the weeks of the ride to the platform. */
export interface DemoMonthReview {
  /** The day of the session, as its frontmatter has it. */
  date: string;
  pushed: { firstWeek: number; lastWeek: number; platform: string };
}

/** The last run of a study that compares types of days. */
export interface DemoStudy {
  id: string;
  prompt: string;
  /** The type of day that the others are compared with. */
  reference: string;
  metrics: StudyMetric[];
  days: StudyDay[];
}

export interface LoadWeek {
  week: string;
  swim: number;
  bike: number;
  run: number;
  strength: number;
}

export interface DemoDashboard {
  id: string;
  prompt: string;
  metric: string;
  weeks: LoadWeek[];
}

export interface SwimSegment {
  distance: number;
  time: string;
  pace: string;
}

export interface DemoTool {
  id: string;
  prompt: string;
  segments: SwimSegment[];
}

export interface DemoData {
  /** The commit of the demo workspace that the snapshot is of, and its day. */
  source: { commit: string; date: string };
  files: DemoFile[];
  /** How many items the inbox holds. */
  inbox: number;
  season: DemoSeason;
  review: DemoReview;
  monthReview: DemoMonthReview;
  study: DemoStudy;
  dashboard: DemoDashboard;
  tool: DemoTool;
}

/**
 * The snapshot of the demo workspace: what the page shows of the workspace,
 * as one JSON file. The build reads the file, not the workspace.
 */
export class DemoSnapshot {
  /** The folders of a workspace, in the order of the page. */
  static readonly folders = ['context', 'coaching-sessions', 'dossiers', 'pins', 'records', 'studies', 'dashboards', 'toolbox'];
  /** The folder where the user drops files. The coach files each of them as a record. */
  static readonly inbox = 'inbox';
  /** The pin that the review of the example writes. */
  static readonly reviewPin = '261119-hr-drift-threshold-even-start';

  static load(file: string): DemoData {
    return JSON.parse(readFileSync(file, 'utf8')) as DemoData;
  }

  /** The file of a snapshot that has this id. */
  static file(data: DemoData, id: string): DemoFile {
    const file = data.files.find((candidate) => candidate.id === id);
    if (!file) throw new Error(`The demo snapshot does not have the file "${id}".`);
    return file;
  }
}
