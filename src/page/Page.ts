import type { Copy } from '../build/Copy.ts';
import type { DemoData } from '../build/DemoSnapshot.ts';
import { html } from '../build/Html.ts';
import { Agent } from './Agent.ts';
import { Coach } from './Coach.ts';
import { Conversation } from './Conversation.ts';
import { Data } from './Data.ts';
import type { Document, SiteCopy } from './Document.ts';
import type { Footer } from './Footer.ts';
import type { Header } from './Header.ts';
import { Lanes } from './Lanes.ts';
import { LapFigure, type Station } from './LapFigure.ts';
import { Loop } from './Loop.ts';
import { Memory } from './Memory.ts';
import { Method } from './Method.ts';
import { OpenSource } from './OpenSource.ts';
import { Questions } from './Questions.ts';
import type { Section } from './Section.ts';
import { Start } from './Start.ts';
import { Tools } from './Tools.ts';
import { Top } from './Top.ts';

/**
 * The main page. Its sections render in the order of `sections()`. A part
 * that does not render stops the build, and the message names its copy file.
 */
export class Page {
  private static readonly siteFile = 'site';

  private readonly copy: Copy;
  private readonly demo: DemoData;
  private readonly frame: Document;
  private readonly header: Header;
  private readonly footer: Footer;

  constructor(copy: Copy, demo: DemoData, frame: Document, header: Header, footer: Footer) {
    this.copy = copy;
    this.demo = demo;
    this.frame = frame;
    this.header = header;
    this.footer = footer;
  }

  render(): string {
    const { copy } = this;
    const site = copy.load<SiteCopy>(Page.siteFile);
    const sections = this.sections();
    const menu = sections.map((section) => copy.within(section.id, () => ({ id: section.id, label: section.menu, note: section.menuNote })));
    const body = html`${copy.within(Page.siteFile, () => this.header.render(`#${sections[0].id}`, menu))}
<main>
${sections.map((section) => copy.within(section.id, () => section.render()))}
</main>
${this.footer.render()}`;
    return copy.within(Page.siteFile, () => this.frame.render({ title: site.title, description: site.description, file: '', plain: false }, body));
  }

  private sections(): Section[] {
    const stations = this.copy.load<{ stations: Station[] }>('lap').stations;
    const figure = new LapFigure(stations);
    const lanes = new Lanes(this.copy);
    const added: Section[] = [
      new Method(this.copy, this.demo, lanes),
      new Memory(this.copy, this.demo, lanes),
      new Data(this.copy, this.demo, lanes),
      new Tools(this.copy, this.demo, lanes),
    ];
    return [
      new Top(this.copy, figure),
      new Agent(this.copy, figure),
      new Loop(this.copy, figure, stations, this.demo),
      new Conversation(this.copy, this.demo),
      new Coach(this.copy, lanes, added),
      ...added,
      new OpenSource(this.copy),
      new Start(this.copy, figure),
      new Questions(this.copy),
    ];
  }
}
