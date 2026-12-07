import { Copy } from '../build/Copy.ts';
import { DemoSnapshot, type DemoData } from '../build/DemoSnapshot.ts';
import { html, type Html } from '../build/Html.ts';
import { AgentHead } from './AgentHead.ts';
import { Days } from './Days.ts';
import { Parts, type StateRange } from './Parts.ts';
import { Ride } from './Ride.ts';
import { Section, type HeadCopy, type SectionCopy } from './Section.ts';

type Speaker = 'user' | 'coach';
type Work = 'reads' | 'pulls' | 'writes' | 'pushes';

/** Where the coach reads or writes: a file of the demo workspace by its id, or the platform of the demo workspace. */
interface NoteCopy {
  file?: string;
  platform?: boolean;
  says?: string;
}

/** A row of a chat: a turn (`speaker` and `speech`) or work of the coach (`work` and `notes`). */
interface RowCopy {
  speaker?: Speaker;
  speech?: string;
  work?: Work;
  notes?: NoteCopy[];
}

export interface ConversationCopy extends SectionCopy, HeadCopy {
  speakers: Record<Speaker, string>;
  work: Record<Work, string>;
  earlier: string;
  ride: string;
  new_chat: string;
  rows: RowCopy[];
  source: string;
}

/**
 * Two chats of the demo workspace, as chat windows. The first one ends: the
 * plan for the next weeks is on the platform. Bob rides. The second one
 * reviews the ride. A turn is a bubble, the coach on one side with the robot
 * head of the agent, Bob on the other. What the coach does between two turns
 * is a wide, low row. The end of the first chat, the ride and each row of the
 * second chat are the states of the graphic.
 */
export class Conversation extends Section<ConversationCopy> {
  /** The end of the first chat draws while the stage comes in. */
  private static readonly earlier: StateRange = { name: 'earlier', from: -0.3, to: -0.05 };
  /** The shares of the travel distance that the ride and the rows of the second chat divide between them. Each one draws in the first part of its share. */
  private static readonly after = { from: 0.02, to: 0.98, draws: 0.7 };
  /** What comes in points to the left, what goes out points to the right. */
  private static readonly arrows: Record<Work, string> = {
    reads: 'M10 6H2M5.5 2.5 2 6l3.5 3.5',
    pulls: 'M10 6H2M5.5 2.5 2 6l3.5 3.5',
    writes: 'M2 6h8M6.5 2.5 10 6 6.5 9.5',
    pushes: 'M2 6h8M6.5 2.5 10 6 6.5 9.5',
  };

  private readonly demo: DemoData;
  /** What the notes say about the ride of the second chat. */
  private readonly values: Record<string, string | number>;

  constructor(words: Copy, demo: DemoData) {
    super('conversation', words);
    this.demo = demo;
    this.values = new Ride(demo.review).values;
  }

  render(): Html {
    const copy = this.copy;
    return html`<section class="conversation" id="${this.id}" data-scroll-stage>
      <div data-travel>
        <div class="conversation__stage" data-stage>
          ${this.head(copy, '', true)}
          <div class="chats">
            ${this.earlierChat()}
            ${this.ride()}
            ${this.newChat()}
          </div>
          <p class="conversation__source">${this.source()}</p>
        </div>
      </div>
    </section>`;
  }

  /** Where the chats are from: the session documents of the two days. */
  private source(): Html {
    const { monthReview, review } = this.demo;
    return this.words.text(Copy.fill(this.copy.source, { earlier_day: Days.short(monthReview.date), review_day: Days.withYear(review.date) }));
  }

  /** The end of the chat of the month review. */
  private earlierChat(): Html {
    const { date, pushed } = this.demo.monthReview;
    const speech = Copy.fill(this.copy.earlier, { first: pushed.firstWeek, last: pushed.lastWeek, platform: pushed.platform });
    return html`<div class="chat chat--earlier">
      <p class="chat__day label">${Days.withWeekday(date)}</p>
      <ol class="chat__window">
        ${this.turn('coach', speech, Conversation.earlier)}
      </ol>
    </div>`;
  }

  private ride(): Html {
    return html`<p class="chats__ride" ${Parts.state(this.share(0))}>
      <svg class="chats__bike" viewBox="0 0 26 18" aria-hidden="true">
        <circle cx="5.5" cy="12" r="4.2"/><circle cx="20.5" cy="12" r="4.2"/>
        <path d="M5.5 12 9.6 4.6h7.6L20.5 12M9.6 4.6 13 12H5.5M13 12l4.2-7.4M8 3h3.4M17.2 4.6l-.9-2.2h2.6"/>
      </svg>
      <span class="label">${this.demo.review.rideDay}</span> ${this.copy.ride}
    </p>`;
  }

  private newChat(): Html {
    return html`<div class="chat">
      <p class="chat__day label">${Days.withWeekday(this.demo.review.date)} <span>${this.copy.new_chat}</span></p>
      <ol class="chat__window">
        ${this.copy.rows.map((row, index) => this.row(row, this.share(index + 1)))}
      </ol>
    </div>`;
  }

  private row(row: RowCopy, range: StateRange): Html {
    if (row.speaker && row.speech) return this.turn(row.speaker, row.speech, range);
    if (row.work && row.notes) return this.work(row.work, row.notes, range);
    throw new Error('A row of the conversation is a turn or work of the coach.');
  }

  private turn(speaker: Speaker, speech: string, range: StateRange): Html {
    const name = this.copy.speakers[speaker];
    const who = speaker === 'coach' ? html`${AgentHead.sign()}<span class="visually-hidden">${name}</span>` : name;
    return html`<li class="chat__turn chat__turn--${speaker}" ${Parts.state(range)}>
      <p class="chat__who label">${who}</p>
      <p class="chat__speech">${Copy.tied(speech)}</p>
    </li>`;
  }

  /** What the coach does between two turns, as a chat shows the work of a model. */
  private work(kind: Work, notes: NoteCopy[], range: StateRange): Html {
    return html`<li class="chat__work" ${Parts.state(range)}>
      <p class="chat__work-name">
        <svg class="chat__arrow" viewBox="0 0 12 12" aria-hidden="true"><path d="${Conversation.arrows[kind]}"/></svg>
        <span class="label">${this.copy.speakers.coach}</span> ${this.copy.work[kind]}
      </p>
      <ul class="chat__notes">
        ${notes.map((note) => html`<li>${this.note(note)}</li>`)}
      </ul>
    </li>`;
  }

  /** Where the coach reads or writes, and what. A file has corners. A platform is round. */
  private note(note: NoteCopy): Html {
    const says = note.says ? html` <span class="chat__says">${Copy.fill(note.says, this.values)}</span>` : '';
    if (note.platform) return html`<span class="chat__place chat__place--platform">${this.demo.monthReview.pushed.platform}</span>${says}`;
    const file = DemoSnapshot.file(this.demo, note.file ?? '');
    return html`<span class="chat__place">${Conversation.place(file.path)}</span>${says}`;
  }

  /** The state of the ride (0) or of a row of the second chat (1 and up). */
  private share(index: number): StateRange {
    const { from, to, draws } = Conversation.after;
    const each = (to - from) / (this.copy.rows.length + 1);
    const start = from + index * each;
    return { name: index ? `row-${index}` : 'ride', from: Conversation.round(start), to: Conversation.round(start + each * draws) };
  }

  /** The place of a file in one line: its first folder and its name. The folders in between are left out. */
  private static place(path: string): string {
    const folders = path.split('/');
    const file = folders.pop();
    return folders.length > 1 ? `${folders[0]}/…/${file}` : `${folders.join('/')}/${file}`;
  }

  private static round(share: number): number {
    return Math.round(share * 1000) / 1000;
  }
}
