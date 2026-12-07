import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Calm } from '../src/client/Calm.ts';
import { CopyButtons } from '../src/client/CopyButtons.ts';
import { LoopStage } from '../src/client/LoopStage.ts';
import { OpenTarget } from '../src/client/OpenTarget.ts';
import { ScopeWheel } from '../src/client/ScopeWheel.ts';
import { StageTravel } from '../src/lib/StageTravel.ts';

test('the copy buttons show where the browser has a clipboard that takes text, and stay hidden where it has none', () => {
  const shows = (clipboard: object | undefined) => {
    const button = { hidden: true, addEventListener: () => {} };
    CopyButtons.for({ querySelectorAll: () => [button] } as unknown as ParentNode, clipboard as Clipboard | undefined)?.start();
    return !button.hidden;
  };
  assert.deepEqual([undefined, {}, { writeText: async () => {} }].map(shows), [false, false, true]);
});

test('the status of a group of copy buttons says "Copied" for as long as a button of the group says it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const status = { textContent: '' };
  const group = { querySelector: (selector: string) => (selector === '[data-copy-status]' ? status : (buttons.find((button) => button.copied) ?? null)) };
  /** A copy button, as far as the script reads it. */
  class Button {
    hidden = true;
    textContent = 'Copy';
    copied = false;
    readonly dataset = { done: 'Copied' };
    readonly parentElement = { querySelector: () => ({ textContent: 'a line' }) };
    press = (): void => {};
    addEventListener(_: string, listener: () => void): void {
      this.press = listener;
    }
    hasAttribute(): boolean {
      return this.copied;
    }
    toggleAttribute(_: string, on: boolean): void {
      this.copied = on;
    }
    removeAttribute(): void {
      this.copied = false;
    }
    closest(): typeof group {
      return group;
    }
  }
  const buttons = [new Button(), new Button()];
  CopyButtons.for({ querySelectorAll: () => buttons } as unknown as ParentNode, { writeText: async () => {} } as unknown as Clipboard)?.start();
  const says = () => [buttons[0].textContent, buttons[1].textContent, status.textContent];
  const pressAfter = async (milliseconds: number, button: Button) => {
    t.mock.timers.tick(milliseconds);
    button.press();
    await new Promise((done) => setImmediate(done));
  };
  await pressAfter(0, buttons[0]);
  assert.deepEqual(says(), ['Copied', 'Copy', 'Copied']);
  await pressAfter(1000, buttons[1]);
  assert.deepEqual(says(), ['Copied', 'Copied', 'Copied']);
  t.mock.timers.tick(600);
  assert.deepEqual(says(), ['Copy', 'Copied', 'Copied']);
  t.mock.timers.tick(1000);
  assert.deepEqual(says(), ['Copy', 'Copy', '']);
});

test('the comet of the stage closes the same share of its distance in the same time, at any frame rate', () => {
  const sixtieth = 1000 / 60;
  const inTwoFramesAt120Hz = 1 - (1 - LoopStage.closes(sixtieth / 2)) ** 2;
  assert.ok(Math.abs(LoopStage.closes(sixtieth) - 0.22) < 1e-12);
  assert.ok(Math.abs(inTwoFramesAt120Hz - LoopStage.closes(sixtieth)) < 1e-12);
  assert.equal(LoopStage.closes(0), 0);
});

test('a stage that stays in view rests at one share of its travel distance: the page scrolls the rest and the share stays', () => {
  const atTheEnd = StageTravel.laidOut({ travelHeight: 840 + 1000 + 270, stageHeight: 840, pinnedAt: 60, restHeights: 0.3, restsAt: 1 });
  assert.deepEqual([atTheEnd.distance, atTheEnd.rest], [1000, 270]);
  assert.deepEqual([-100, 0, 500, 1000, 1100, 1270, 1370].map((scrolled) => atTheEnd.shareAt(scrolled)), [-0.1, 0, 0.5, 1, 1, 1, 1.1]);
  const beforeTheEnd = new StageTravel(1000, 250, 0.8);
  assert.deepEqual([0, 400, 800, 900, 1050, 1150, 1250, 1350].map((scrolled) => beforeTheEnd.shareAt(scrolled)), [0, 0.4, 0.8, 0.8, 0.8, 0.9, 1, 1.1]);
});

test('a share of the travel distance of a stage is a scroll distance: after the rest it is the rest further down, and a stage that scrolls by has none', () => {
  const atTheEnd = new StageTravel(1000, 270, 1);
  const beforeTheEnd = new StageTravel(1000, 250, 0.8);
  assert.deepEqual([0, 0.25, 0.9, 1].map((share) => atTheEnd.scrolledAt(share)), [0, 250, 900, 1000]);
  assert.deepEqual([0, 0.25, 0.8, 0.9, 1].map((share) => beforeTheEnd.scrolledAt(share)), [0, 250, 800, 1150, 1250]);
  for (const share of [0, 0.25, 0.8, 0.9, 1]) assert.equal(beforeTheEnd.shareAt(beforeTheEnd.scrolledAt(share)), share);
  const scrollsBy = StageTravel.laidOut({ travelHeight: 700, stageHeight: 700, pinnedAt: 0, restHeights: 0, restsAt: 1 });
  assert.deepEqual([scrollsBy.distance, scrollsBy.rest, scrollsBy.scrolledAt(0.6)], [0, 0, 0]);
});

test('a hand that lets go of the wheel of the scopes leaves it at the nearest scope, and a turn of more than a part of a slot goes at least to the next scope', () => {
  const settled = (from: number, turned: number) => ScopeWheel.settled(from, turned);
  assert.deepEqual([0, 0.1, -0.1, ScopeWheel.stepAt, -ScopeWheel.stepAt].map((turned) => settled(2, turned)), [2, 2, 2, 2, 2]);
  assert.deepEqual([0.2, 0.6, 1.4, 1.6, 2.2].map((turned) => settled(2, turned)), [3, 3, 3, 4, 4]);
  assert.deepEqual([-0.2, -0.6, -1.4, -1.6].map((turned) => settled(2, turned)), [1, 1, 1, 0]);
  const onItsWay = [settled(2.6, 0.2), settled(2.4, 0.2), settled(2.4, -0.2), settled(2.6, -0.2), settled(2.4, 0.05), settled(2.6, 0.05)];
  assert.deepEqual(onItsWay, [3, 3, 2, 2, 2, 3]);
});

test('the wheel of the scopes has no end: a turn before its first scope or after its last one is a turn within one lap', () => {
  assert.deepEqual([ScopeWheel.settled(0, -0.2), ScopeWheel.settled(4, 1)], [-1, 5]);
  assert.deepEqual([-1, 5, 7.5, -0.25, 0, 4.75, -5].map((turn) => ScopeWheel.lapped(turn, 5)), [4, 0, 2.5, 4.75, 0, 4.75, 0]);
});

test('a wheel step turns the wheel of the scopes only when it goes more to the side than up or down', () => {
  const sideways = (steps: number[][]) => steps.map(([x, y]) => ScopeWheel.sideways(x, y));
  assert.deepEqual(sideways([[10, 0], [-10, 3], [10, -9.9]]), [true, true, true]);
  assert.deepEqual(sideways([[0, 100], [0, -100], [3, -10], [10, 10], [-10, 10], [0, 0]]), [false, false, false, false, false, false]);
});

test('a hash names the id that it encodes, and a hash that is no encoded id names none', () => {
  assert.deepEqual(['#q-cost', '#a%20b', '', '#', '#%', '#100%'].map(OpenTarget.idOf), ['q-cost', 'a b', '', '', '', '']);
});

test('the page is calm with reduced motion and from the start of a print to its end, and it says each change', () => {
  class Media extends EventTarget {
    matches = false;
  }
  class View extends EventTarget {
    readonly media = new Media();
    asked = '';
    matchMedia(query: string): Media {
      this.asked = query;
      return this.media;
    }
  }
  const view = new View();
  const calm = new Calm(view as unknown as Window);
  let changes = 0;
  calm.onChange(() => changes++);
  assert.equal(view.asked, '(prefers-reduced-motion: reduce), print');
  assert.deepEqual([calm.matches, changes], [false, 0]);
  view.dispatchEvent(new Event('beforeprint'));
  assert.deepEqual([calm.matches, changes], [true, 1]);
  view.dispatchEvent(new Event('afterprint'));
  assert.deepEqual([calm.matches, changes], [false, 2]);
  view.media.matches = true;
  view.media.dispatchEvent(new Event('change'));
  assert.deepEqual([calm.matches, changes], [true, 3]);
});
