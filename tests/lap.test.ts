import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { FigurePlace } from '../src/client/FigurePlace.ts';
import { WayPosition } from '../src/client/WayPosition.ts';
import { BrandMark, type Point } from '../src/lib/BrandMark.ts';
import { Comet } from '../src/lib/Comet.ts';
import { LapTrack } from '../src/lib/LapTrack.ts';

const track = new LapTrack(BrandMark.fullCut);
const comet = new Comet(track);

/** The two edges of the mark as polylines, read from the path itself. */
function markEdges(stepsPerSegment: number): Point[][] {
  const [outerPart, innerPart] = BrandMark.fullCut.split('A');
  const read = (text: string) => (text.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  return [read(outerPart), read(innerPart).slice(5)].map((values) => {
    const edge: Point[] = [{ x: values[0], y: values[1] }];
    for (let i = 2; i + 5 < values.length; i += 6) {
      const start = edge[edge.length - 1];
      const [c1, c2, end] = [0, 2, 4].map((o) => ({ x: values[i + o], y: values[i + o + 1] }));
      for (let step = 1; step <= stepsPerSegment; step++) {
        const t = step / stepsPerSegment;
        const u = 1 - t;
        const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
        edge.push({
          x: start.x * w[0] + c1.x * w[1] + c2.x * w[2] + end.x * w[3],
          y: start.y * w[0] + c1.y * w[1] + c2.y * w[2] + end.y * w[3],
        });
      }
    }
    return edge;
  });
}

function distanceToPolyline(point: Point, line: Point[]): number {
  let best = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i];
    const b = line[i + 1];
    const lengthSquared = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    const t = Math.min(1, Math.max(0, ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / lengthSquared));
    best = Math.min(best, Math.hypot(point.x - a.x - t * (b.x - a.x), point.y - a.y - t * (b.y - a.y)));
  }
  return best;
}

test('the path constant is the path of the logo files', () => {
  for (const file of ['zato-mark-light.svg', 'zato-mark-dark.svg', 'zato-lockup-light.svg', 'zato-lockup-dark.svg']) {
    const svg = readFileSync(new URL(`../src/brand/${file}`, import.meta.url), 'utf8');
    assert.ok(svg.includes(`d="${BrandMark.fullCut}"`), file);
    assert.ok(svg.includes(`transform="${BrandMark.frameTransform}"`), file);
  }
});

test('the lap is the mark plus the piece the mark leaves open', () => {
  const tip = track.pointAt(0);
  const head = track.pointAt(track.markEnd);
  const gap = Math.hypot(tip.x - head.x, tip.y - head.y);
  assert.ok(Math.abs(gap - 14.51) < 0.02, `gap ${gap}`);
  assert.ok(Math.abs(track.length * (1 - track.markEnd) - gap) < 0.02);
  assert.ok(Math.abs(track.markEnd - 0.905) < 0.002, `mark end ${track.markEnd}`);
  assert.ok(Math.abs(track.headRadius - 4.213) < 0.01, `head radius ${track.headRadius}`);
  const wrapped = track.pointAt(1);
  assert.ok(Math.hypot(tip.x - wrapped.x, tip.y - wrapped.y) < 1e-9);
});

test('a fraction a hair below zero is the start line, not a point past the end of the lap', () => {
  const start = track.pointAt(0);
  for (const fraction of [-1e-18, -1e-16, 1 - 1e-17, 2]) {
    const point = track.pointAt(fraction);
    assert.ok(Math.hypot(point.x - start.x, point.y - start.y) < 1e-6, String(fraction));
  }
  assert.doesNotThrow(() => comet.outline(-1e-18));
});

test('the comet at the end of its lap is the mark', () => {
  const { outer, inner } = comet.edges(track.markEnd);
  const [markOuter, markInner] = markEdges(40);
  const worst = Math.max(
    ...outer.map((p) => distanceToPolyline(p, markOuter)),
    ...inner.map((p) => distanceToPolyline(p, markInner)),
  );
  assert.ok(worst < 0.03, `largest distance from the mark outline: ${worst.toFixed(4)} of 64 units`);
});

test('the comet at rest is the path of the logo, character by character', () => {
  assert.equal(comet.outline(track.markEnd), BrandMark.fullCut);
  assert.notEqual(comet.outline(track.markEnd, 0.02), BrandMark.fullCut);
  assert.notEqual(comet.outline(track.markEnd - 0.01), BrandMark.fullCut);
});

test('the comet at the start of its lap is the head alone', () => {
  const { outer, inner } = comet.edges(0);
  const start = track.pointAt(0);
  for (const p of [...outer, ...inner]) {
    assert.ok(Math.hypot(p.x - start.x, p.y - start.y) <= track.headRadius + 1e-6);
  }
});

test('the outline is one closed path with a round head', () => {
  const d = comet.outline(0.5);
  assert.match(d, /^M[-\d. L]+A4\.21 4\.21 0 0 1 [-\d. ]+L[-\d. L]+Z$/);
});

test('the frame transform puts the start line at the upper right and the head at the top', () => {
  const start = BrandMark.toBox(track.pointAt(0));
  const head = BrandMark.toBox(track.pointAt(track.markEnd));
  assert.ok(start.x > 45 && start.y < 26, JSON.stringify(start));
  assert.ok(head.y < 15 && head.x > 32 && head.x < 44, JSON.stringify(head));
});

/** Which way holds the mark, when the figure that shows rests on the ways of `resting`. */
function holder(values: number[], resting: number[] = []): number {
  return WayPosition.holder(
    values.map((value) => new WayPosition(value)),
    (way) => resting.includes(way),
  );
}

test('the mark is on a way from the bottom edge of the window to the place of the stage, and its share stays from 0 to 1', () => {
  assert.deepEqual([-0.2, 0, 0.3, 1, 1.4].map((value) => new WayPosition(value).open), [false, false, true, false, false]);
  assert.deepEqual([-0.2, 0, 0.3, 1, 1.4].map((value) => new WayPosition(value).share), [0, 0, 0.3, 1, 1]);
  assert.deepEqual([-0.2, 0, 0.3, 1, 1.4].map((value) => new WayPosition(value).started), [false, false, true, true, true]);
  assert.deepEqual([-0.2, 0, 0.3, 1, 1.4].map((value) => new WayPosition(value).arrived), [false, false, false, true, true]);
});

test('a way is near from its reach before it to its reach after it, and not while the mark is on it', () => {
  const reach = WayPosition.reach;
  assert.deepEqual([-reach, 0.01 - reach, 0, 0.5, 1, 0.99 + reach, 1 + reach].map((value) => new WayPosition(value).near), [false, true, true, false, true, true, false]);
});

test('the way with the mark on it holds the mark, also next to a way with a figure at rest', () => {
  assert.equal(holder([1.2, 0.4], [0, 1]), 1);
  assert.equal(holder([0.4, -0.2], [0, 1]), 0);
});

test('a way that is near holds the mark only while the figure that shows rests: the first figure before the way, the next one after it', () => {
  const askedForTheNextFigure: boolean[] = [];
  const rests = (_way: number, arrived: boolean) => {
    askedForTheNextFigure.push(arrived);
    return true;
  };
  assert.equal(WayPosition.holder([new WayPosition(-0.3)], rests), 0);
  assert.equal(WayPosition.holder([new WayPosition(1.3)], rests), 0);
  assert.deepEqual(askedForTheNextFigure, [false, true]);
  assert.equal(holder([-0.3]), -1);
  assert.equal(holder([1.3, -0.3], [1]), 1);
});

test('a way out of reach and a closed way hold nothing', () => {
  assert.equal(holder([-0.6, 1.6], [0, 1]), -1);
  assert.equal(WayPosition.holder([WayPosition.closed], () => true), -1);
  assert.deepEqual([WayPosition.closed.open, WayPosition.closed.near], [false, false]);
});

test('a figure on a way is moved and scaled from the place where it rests', () => {
  const home = new FigurePlace(900, 180, 490);
  const next = new FigurePlace(805, 180, 620);
  const halfway = home.towards(next, 0.5);
  assert.deepEqual([halfway.left, halfway.top, halfway.size], [852.5, 180, 555]);
  assert.equal(home.transformTo(halfway), 'translate(-47.50px, 0.00px) scale(1.1327)');
  assert.equal(home.zoomTo(halfway), '1.1327');
  assert.equal(next.transformTo(halfway), 'translate(47.50px, 0.00px) scale(0.8952)');
});

test('a figure that stays where it rests gets no transform, also when its place is a hair off', () => {
  const home = new FigurePlace(900, 180, 490);
  assert.equal(home.transformTo(home), 'none');
  assert.equal(home.transformTo(new FigurePlace(900.004, 179.996, 490.00001)), 'none');
  assert.equal(home.zoomTo(home), '1.0000');
  assert.equal(home.transformTo(new FigurePlace(900, 180.01, 490)), 'translate(0.00px, 0.01px) scale(1.0000)');
});
