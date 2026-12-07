import { html, raw, type Html } from '../build/Html.ts';
import type { MotionCopy } from './Document.ts';

/** One state of a graphic: its name and the shares of the scroll distance between which it draws. */
export interface StateRange {
  name: string;
  from: number;
  to: number;
}

/** Markup that several sections share. */
export class Parts {
  private static readonly foldersShown = 2;

  /** The attributes of a state of a graphic. The script reads them. */
  static state(range: StateRange): Html {
    return raw(`data-state="${range.name}" data-from="${range.from}" data-to="${range.to}"`);
  }

  /**
   * The button that pauses the motion that starts by itself. The script shows
   * it when there is such motion. Each button of the page pauses all of it.
   */
  static motionToggle(names: MotionCopy): Html {
    return html`<button class="motion-toggle" type="button" data-motion-toggle hidden>
      <svg class="motion-toggle__icon" viewBox="0 0 10 10" aria-hidden="true">
        <path class="motion-toggle__pause" d="M2.5 1v8M7.5 1v8"/>
        <path class="motion-toggle__play" d="M2.5 1l6 4-6 4z"/>
      </svg>
      <span class="visually-hidden motion-toggle__pause">${names.pause}</span>
      <span class="visually-hidden motion-toggle__play">${names.play}</span>
    </button>`;
  }

  /**
   * The place of a file in two lines: its first folders, then its name.
   * Folders in between are left out.
   */
  static place(path: string): Html {
    const folders = path.split('/');
    const file = folders.pop();
    const shown = folders.length > Parts.foldersShown ? [...folders.slice(0, Parts.foldersShown), '…'] : folders;
    return html`<span class="place"><span class="place__folders">${shown.join('/')}/</span> <span class="place__file">${file}</span></span>`;
  }

  /** Something written down in a file: the place of the file, in mono, and what it says, below. */
  static note(path: string, says: Html | string): Html {
    return html`<span class="note"><span class="note__place">${Parts.place(path)}</span><span class="note__says">${says}</span></span>`;
  }
}
