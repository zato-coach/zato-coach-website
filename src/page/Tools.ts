import type { Copy } from '../build/Copy.ts';
import type { DemoData } from '../build/DemoSnapshot.ts';
import { html, type Html } from '../build/Html.ts';
import type { Lanes } from './Lanes.ts';
import { LoadChart, type DashboardCopy } from './LoadChart.ts';
import { Parts } from './Parts.ts';
import { Section, type SectionCopy } from './Section.ts';
import { StudyChart, type StudyCopy } from './StudyChart.ts';

interface ToolCopy {
  kind: string;
  finding: string;
  sample: string;
  columns: string[];
}

export interface ToolsCopy extends SectionCopy {
  headline: string;
  beta: string;
  lead: string;
  speaker: string;
  verb: string;
  table: string;
  study: StudyCopy;
  dashboard: DashboardCopy;
  tool: ToolCopy;
}

interface Case {
  state: string;
  kind: string;
  /** The folder of the result in the workspace. */
  folder: string;
  prompt: string;
  finding: string;
  note?: string;
  body: Html;
  table?: Html;
}

/**
 * The section "A team of analysts": three questions that need code. Each one
 * is a pair: what Bob asked, word for word, and what the subagent built.
 */
export class Tools extends Section<ToolsCopy> {
  private readonly demo: DemoData;

  constructor(words: Copy, demo: DemoData, lanes: Lanes) {
    super('tools', words, lanes);
    this.demo = demo;
  }

  render(): Html {
    const copy = this.copy;
    return html`<section class="tools" id="${this.id}" data-scroll-stage>
      <div data-travel>
        <div class="tools__stage" data-stage>
          ${this.head(copy, copy.beta)}
          <ol class="cases">
            ${this.cases().map((entry) => this.pair(entry))}
          </ol>
        </div>
      </div>
    </section>`;
  }

  private cases(): Case[] {
    const { study, dashboard, tool } = this.demo;
    const dots = new StudyChart(study, this.copy.study);
    const load = new LoadChart(dashboard, this.copy.dashboard);
    return [
      { state: 'study', kind: this.copy.study.kind, folder: `studies/${study.id}/`, prompt: study.prompt, finding: dots.finding, body: dots.render(), table: dots.table(this.copy.table) },
      {
        state: 'dashboard',
        kind: this.copy.dashboard.kind,
        folder: `dashboards/${dashboard.id}/`,
        prompt: dashboard.prompt,
        finding: this.copy.dashboard.finding,
        note: load.source,
        body: load.render(),
        table: load.table(this.copy.table),
      },
      { state: 'tool', kind: this.copy.tool.kind, folder: `toolbox/${tool.id}/`, prompt: tool.prompt, finding: this.copy.tool.finding, note: this.copy.tool.sample, body: this.segments() },
    ];
  }

  /** One pair: the prompt on one side, the result on the other. The result draws when it comes into the window. */
  private pair(entry: Case): Html {
    return html`<li class="case">
      <div class="case__ask">
        <p class="case__who label">${this.copy.speaker} <span>${this.copy.verb}</span></p>
        <p class="case__prompt">${entry.prompt}</p>
      </div>
      <div class="case__result">
        <p class="case__kind label">${entry.kind} <span>${entry.folder}</span></p>
        <p class="case__finding">${entry.finding}</p>
        ${entry.note ? html`<p class="case__note">${entry.note}</p>` : ''}
        <div class="case__body" ${Parts.state({ name: entry.state, from: 0, to: 1 })}>${entry.body}</div>
        ${entry.table ?? ''}
      </div>
    </li>`;
  }

  /** What the tool prints for its sample swim: one row per segment. */
  private segments(): Html {
    const segments = this.demo.tool.segments;
    return html`<table class="segments" style="--n:${segments.length}">
      <thead><tr>${this.copy.tool.columns.map((column) => html`<th scope="col">${column}</th>`)}</tr></thead>
      <tbody>
        ${segments.map((segment, index) => html`<tr style="--i:${index}"><td>${index + 1}</td><td>${segment.distance}m</td><td>${segment.time}</td><td>${segment.pace}</td></tr>`)}
      </tbody>
    </table>`;
  }
}
