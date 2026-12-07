import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parse } from 'yaml';
import { Copy } from '../src/build/Copy.ts';
import { DemoSnapshot, type DemoData } from '../src/build/DemoSnapshot.ts';
import { SitePaths } from '../src/build/SiteBuilder.ts';
import { Wikilink } from '../src/build/Wikilink.ts';
import { ChartParts } from '../src/page/ChartParts.ts';
import { ContextLayers } from '../src/page/ContextLayers.ts';
import { Days } from '../src/page/Days.ts';
import { Lanes } from '../src/page/Lanes.ts';
import { LoadChart } from '../src/page/LoadChart.ts';
import { Memory } from '../src/page/Memory.ts';
import { Ride } from '../src/page/Ride.ts';
import { Start, type StepCopy } from '../src/page/Start.ts';
import { WorkspaceTree } from '../src/page/WorkspaceTree.ts';
import { BrandMark } from '../src/lib/BrandMark.ts';
import { Comet } from '../src/lib/Comet.ts';
import { LapTrack } from '../src/lib/LapTrack.ts';
import { copyOf, demo } from './inputs.ts';
import { page, shownText, plain, styles } from './built.ts';

const loopCopy = copyOf('loop');
const lapCopy = copyOf('lap');
/** The days of the sessions of the demo workspace, from the first to the last. */
const sessionDays = demo.files.filter((file) => file.path.startsWith('coaching-sessions/')).map((file) => String(parse(file.front!).date)).sort();

test('the static page shows the mark itself in the first screen, in the figure of the agent and on the stage of the loop, with the agent in it', () => {
  assert.equal(page.split(`data-comet d="${BrandMark.fullCut}"`).length - 1, 3);
  assert.equal(page.split('class="agent-head lap__agent"').length - 1, 3);
});

test('each label of a figure names its side at the point of the track as a percentage: the styles turn the label around that side', () => {
  const sides = [...page.matchAll(/--t[xy]:([^;"]*)/g)].map((match) => match[1]);
  assert.deepEqual([...new Set(sides)].sort(), ['-100%', '-50%', '0%']);
});

test('the figure of the agent shows each platform of the list with a line to it, ends open, and says so in words', () => {
  const { names, more } = copyOf('data').platforms;
  const shown = [...page.matchAll(/class="agent__platform(?: [^"]*)?"[^>]*>([^<]*)</g)].map((match) => match[1]);
  assert.deepEqual(shown, [...names, more]);
  assert.equal(page.split('class="agent__link agent__link--platform"').length - 1, shown.length);
  assert.equal(page.split('class="agent__platform agent__platform--more"').length - 1, 1);
  const figure = copyOf('agent').figure;
  assert.ok(page.includes(Copy.fill(figure.alt, { platforms: names.join(', '), files: figure.inbox.files.join(', ') }).replace(/\s+/g, ' ').trim()));
});

test('the figure of the agent has an inbox: the examples of the copy above it, and one file for each that goes into the workspace', () => {
  const { label, files } = copyOf('agent').figure.inbox;
  const dropped = [...page.matchAll(/class="agent__drop"[^>]*>([^<]*)</g)].map((match) => match[1]);
  assert.deepEqual(dropped, files);
  assert.ok(new RegExp(`class="agent__tray label"[^>]*data-state="inbox"[^>]*>${label}<`).test(page));
  assert.equal(page.split('class="agent__file agent__file--moves"').length - 1, files.length);
  assert.equal(page.split('class="agent__file agent__file--filed"').length - 1, files.length);
});

test('a comet with a short tail has a full head', () => {
  const comet = new Comet(new LapTrack(BrandMark.fullCut));
  assert.equal(comet.outline(0).split('M').length - 1, 2);
  assert.equal(comet.outline(0.5).split('M').length - 1, 1);
});

test('the intervals of a ride start after the warm-up and after each rest', () => {
  const ride = new Ride({ ...demo.review, minutes: 16, plan: { warmUp: 3, repeats: 2, minutes: 4, rest: 2, low: 0, high: 0 } });
  const minutes = Array.from({ length: ride.minutes }, (_, minute) => (ride.isHardMinute(minute) ? 'x' : '.')).join('');
  assert.equal(minutes, '...xxxx..xxxx...');
});

test('the stage shows one tick per minute of the ride, longer in the intervals', () => {
  const { minutes, plan } = demo.review;
  assert.equal(page.split('class="lap__minute').length - 1, minutes);
  assert.equal(page.split('class="lap__minute lap__minute--hard"').length - 1, plan.repeats * plan.minutes);
});

test('the finding draws every row of the readout from one point on one scale', () => {
  const lines = [...page.matchAll(/class="lap__trend" data-row="(\d+)" pathLength="1" x1="([\d.-]+)" y1="([\d.-]+)" x2="([\d.-]+)" y2="([\d.-]+)"/g)];
  const { intervals } = demo.review;
  const first = intervals[0];
  const last = intervals[intervals.length - 1];
  const rows = [
    [first.power, last.power],
    [first.heartRate, last.heartRate],
  ];
  assert.equal(lines.length, rows.length);
  const unitsPerPercent = lines.map(([, row, x1, y1, , y2]) => {
    const [from, to] = rows[Number(row)];
    assert.equal(`${x1} ${y1}`, `${lines[0][2]} ${lines[0][3]}`);
    return (Number(y1) - Number(y2)) / ((to / from - 1) * 100);
  });
  for (const value of unitsPerPercent) {
    assert.ok(value > 0 && Math.abs(value - unitsPerPercent[0]) < 0.02, unitsPerPercent.join(', '));
  }
});

test('each step of the loop says where it starts and lights a station of the lap', () => {
  const steps = [...page.matchAll(/<li class="step" data-step="[^"]+" data-from="([^"]+)" data-head="[^"]+" data-lights="([^"]+)">/g)];
  assert.equal(steps.length, loopCopy.steps.length);
  const starts = steps.map((step) => Number(step[1]));
  assert.equal(starts[0], 0);
  assert.deepEqual(starts, [...starts].sort((a, b) => a - b));
  const stations = lapCopy.stations.map((station: { id: string }) => station.id);
  for (const step of steps) assert.ok(stations.includes(step[2]), step[2]);
});

test('the stage as built shows the end of the lap: the pin, the second lap and its start', () => {
  assert.ok(page.includes(DemoSnapshot.file(demo, DemoSnapshot.reviewPin).title!));
  assert.match(page, /<span data-lap-number>2<\/span>/);
  assert.ok(page.includes(`<span class="lap__next-start">${Copy.fill(loopCopy.stage.next_start, { watts: demo.review.nextStart })}</span>`));
});

test('the copy about the ride gets each number and each day from the review, by its name', () => {
  const next = { day: 'Mar 9', week: 4, workout: '3 x 8 min at 250 W' };
  const intervals = [{ power: 251, heartRate: 150 }, { power: 249, heartRate: 155 }, { power: 240, heartRate: 161 }];
  const ride = new Ride({ ...demo.review, rideDay: 'Mon Mar 2', minutes: 50, plan: { warmUp: 10, repeats: 3, minutes: 8, rest: 4, low: 245, high: 255 }, intervals, next });
  assert.deepEqual(ride.values, {
    repeats: 3, interval_minutes: 8, low: 245, high: 255, ride_day: 'Mar 2', ride_minutes: 50, last: 3,
    power_1: 251, heart_rate_1: 150, power_2: 249, heart_rate_2: 155, power_3: 240, heart_rate_3: 161,
    next_day: 'Mar 9', next_week: 4, next_workout: '3 x 8 min at 250 W',
  });
});

test('the steps of the loop, the description of its stage and the notes of the chat show the values of the ride: no number of it is typed, and each interval is named', () => {
  const values = { ...new Ride(demo.review).values, race: demo.season.race.name, pin_title: DemoSnapshot.file(demo, DemoSnapshot.reviewPin).title };
  const notes: string[] = copyOf('conversation').rows.flatMap((row: { notes?: { says?: string }[] }) => row.notes ?? []).flatMap((note: { says?: string }) => note.says ?? []);
  const lines: string[] = [...loopCopy.steps.map((step: { example: string }) => step.example), loopCopy.stage.alt, ...notes];
  const untied = page.replaceAll('\u00a0', ' ');
  for (const line of lines) {
    assert.doesNotMatch(line.replace(/\{\w+\}/g, '').replace(/\b[Ii]nterval \d\b/g, ''), /\d/, line);
    assert.ok(untied.includes(Copy.fill(line.trim(), values)), line);
  }
  for (const name of Object.keys(values).filter((candidate) => /_\d+$/.test(candidate))) assert.ok(lines.some((line) => line.includes(`{${name}}`)), name);
  assert.doesNotMatch(page, /\{\w+\}/);
});

test('a number stays on one line with its unit and with what it counts, in each turn of the chat and in each step of the loop', () => {
  assert.equal(Copy.tied('From 2 x 15 min at 225 to 238 W to 230 W, 150 bpm in week 6.'), 'From 2\u00a0x\u00a015\u00a0min at 225 to 238\u00a0W to 230\u00a0W, 150\u00a0bpm in week 6.');
  const shown = (name: string) => [...page.matchAll(new RegExp(`<p class="${name}">([^]*?)</p>`, 'g'))].map((match) => match[1]);
  for (const text of [...shown('chat__speech'), ...shown('step__example')]) assert.doesNotMatch(text, /\d (?:x|W|min|bpm)\b|\bx \d/, text);
  const nextLap = page.match(/data-step="next"[^]*?<p class="step__example">([^]*?)<\/p>/)![1];
  assert.match(nextLap, /\d\u00a0W\b/);
  assert.ok(shown('chat__speech').some((speech) => /\d\u00a0W\b/.test(speech)));
});

test('the review step compares the first interval of the ride with the last one, as the readout of the stage does: the power falls and the heart rate rises', () => {
  const [first, last] = [demo.review.intervals[0], demo.review.intervals.at(-1)!];
  assert.ok(last.power < first.power && last.heartRate > first.heartRate);
  assert.ok(loopCopy.steps.find((step: { station: string }) => step.station === 'review').example.includes('interval {last}'));
});

test('the learn step names the pin that the review wrote by its title, as the pin on the stage does', () => {
  const title = DemoSnapshot.file(demo, DemoSnapshot.reviewPin).title!;
  const learn = page.match(/<li class="step" data-step="learn"[\s\S]*?<\/li>/)![0];
  assert.ok(learn.includes(title), learn);
  assert.ok(page.includes(`<span class="lap__pin-title">${title}</span>`));
  assert.ok(loopCopy.steps.find((step: { station: string }) => step.station === 'learn').example.includes('{pin_title}'));
});

test('the loop names the pin of the review as the demo workspace files it: an open question, in the folder of the open questions', () => {
  const [pins, category] = DemoSnapshot.file(demo, DemoSnapshot.reviewPin).path.split('/');
  const kind = category.replace(/-/g, ' ').replace(/s$/, '');
  const learn = loopCopy.steps.find((step: { station: string }) => step.station === 'learn').example;
  assert.ok(learn.includes(`an ${kind}: {pin_title}`), learn);
  assert.ok(loopCopy.stage.alt.replace(/\s+/g, ' ').includes(`an ${kind} in the folder ${pins}/${category}/.`), loopCopy.stage.alt);
});

test('the stage of the agent rests before the state in which its setup leaves: each other state is complete then. Each other stage rests at its end', () => {
  const stages = [...page.matchAll(/<div class="([a-z-]+)__stage" data-stage([^>]*)>/g)].map((match) => [match[1], match[2]]);
  const states = [...page.split('<section class="agent"')[1].split('</section>')[0].matchAll(/data-state="([a-z-]+)" data-from="([\d.-]+)" data-to="([\d.-]+)"/g)];
  const leave = states.find((state) => state[1] === 'leave')!;
  assert.ok(stages.length >= 4 && states.length >= 5);
  assert.deepEqual(stages.filter(([, rests]) => rests), [['agent', ` data-rests="${leave[2]}"`]]);
  for (const [, name, , to] of states) assert.ok(name === 'leave' || Number(to) <= Number(leave[2]), name);
});

test('the height of a stage that stays in view has its travel distance and its rest, and the styles hold that height before the stages have decided', () => {
  assert.match(styles, /:root\{[^}]*--rest: ?0?\.\d+[;}]/);
  assert.ok(styles.includes('[data-travel]{--pinned: calc(100svh - var(--header) + var(--travel) + var(--rest) * 100svh)}'));
  const holders = [...styles.matchAll(/([^{}]+)\{(min-height|height):var\(--pinned\)\}/g)].map((match) => `${match[1]} ${match[2]}`);
  assert.deepEqual(holders.sort(), ['.js:not(.decided) [data-travel] min-height', '.loop[data-live] .loop__travel height', '[data-scroll-stage][data-live=pinned] [data-travel] height']);
  assert.doesNotMatch(styles, /height:calc\(100svh[^;}]*var\(--travel\)/);
});

test('the scopes are a wheel only while the visitor has not paused the motion: each rule of the wheel says so', () => {
  const wheel = [...styles.matchAll(/\.js[^{},]*\.scope[^{},]*/g)].map((match) => match[0]);
  assert.ok(wheel.length >= 8);
  for (const selector of wheel) assert.ok(selector.startsWith('.js:not([data-motion-paused]) '), selector);
});

test('the track of the scopes has the command that plans, the scopes in the order of the copy, and the command that reviews: a second copy of the row is hidden from screen readers', () => {
  const names = (list: string) => [...list.matchAll(/<p class="scope__name label">([^<]+)<\/p>/g)].map((match) => match[1]);
  const track = page.match(/<div class="scopes__track">([\s\S]*?)<p class="scopes__caption">/)![1];
  const lists = [...track.matchAll(/<ul class="scopes__list"( aria-hidden="true")?>([\s\S]*?)<\/ul>/g)];
  const commands = [...track.matchAll(/<p class="scopes__command"><code>([^<]+)<\/code><\/p>/g)];
  assert.deepEqual(lists.map((list) => list[1]), [undefined, ' aria-hidden="true"']);
  assert.deepEqual(names(lists[0][2]), loopCopy.scopes.rows.map((row: { name: string }) => row.name));
  assert.equal(lists[1][2], lists[0][2]);
  assert.deepEqual(commands.map((command) => command[1]), [loopCopy.scopes.commands.plan, loopCopy.scopes.commands.review]);
  assert.ok(commands[0].index! < lists[0].index! && lists[1].index! < commands[1].index!);
});

test('the track of the scopes has a button at each end of the wheel that turns it by one scope, with its name from the copy', () => {
  const track = page.match(/<div class="scopes__track">([\s\S]*?)<p class="scopes__caption">/)![1];
  const turns = [...track.matchAll(/<button class="scopes__turn" type="button" data-turn="(-?1)"><span class="visually-hidden">([^<]+)<\/span><\/button>/g)];
  const wheel = track.indexOf('<div class="scopes__wheel">');
  assert.deepEqual(turns.map((turn) => [turn[1], turn[2]]), [['-1', loopCopy.scopes.turn.previous], ['1', loopCopy.scopes.turn.next]]);
  assert.ok(turns[0].index! < wheel && wheel < turns[1].index!);
  assert.equal(track.split('<button').length - 1, 2);
  assert.match(track, /<div class="scopes__window" data-wheel>\s*<div class="scopes__row" data-wheel-row>/);
});

test('the buttons of the wheel have a box from the styles alone, and only while the scopes are a wheel: on a screen, with motion, with the script, and not paused', () => {
  const wheel = styles.match(/@media screen and \(prefers-reduced-motion:no-preference\)\{((?:[^{}]+\{[^{}]*\})+)\}/)![1];
  const boxes = (sheet: string) => [...sheet.matchAll(/([^{}]*\.scopes__turn(?![\w-])[^{}]*)\{[^}]*display:([^;}]+)/g)].map((match) => `${match[1]} ${match[2]}`);
  assert.deepEqual(boxes(styles.replace(wheel, '')), ['.scopes__list[aria-hidden],.scopes__turn none']);
  assert.deepEqual(boxes(wheel), ['.js:not([data-motion-paused]) .scopes__turn block']);
});

test('a swipe up or down over the wheel of the scopes is left to the browser, and a row that a hand holds does not turn by itself', () => {
  const rule = (selector: string) => styles.split(`${selector}{`)[1].split('}')[0];
  assert.match(rule('.js:not([data-motion-paused]) .scopes__window'), /touch-action:pan-y pinch-zoom/);
  assert.match(rule('.js:not([data-motion-paused]) .scopes__row[data-held]'), /animation:none/);
  assert.match(rule('.js:not([data-motion-paused]) .scopes__row'), /animation-delay:calc\(var\(--from, ?0\) \* -4s\)/);
});

test('the wheel of the scopes is of the day of the last session of the demo workspace: each lap has the share that Bob has run before that day, and its words are of the season in the workspace', () => {
  const { season, monthReview } = demo;
  const day = sessionDays.at(-1)!;
  const daysFrom = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;
  const share = (from: string, days: number) => Math.round((daysFrom(from, day) / days) * 100) / 100;
  const weekStart = (week: number) => Days.later(season.block.from, (week - 1) * 7);
  const weeks = (daysFrom(season.block.from, season.block.to) + 1) / 7;
  const week = Math.floor(daysFrom(season.block.from, day) / 7) + 1;
  const { firstWeek, lastWeek } = monthReview.pushed;
  const raceMonth = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(new Date(season.race.day));
  const laps: Record<string, { progress: number; words: string[] }> = {
    Season: { progress: share(season.from, daysFrom(season.from, season.race.day)), words: [season.race.name.split(' ').at(-1)!, raceMonth] },
    Block: { progress: share(season.block.from, weeks * 7), words: [season.block.name, Days.short(season.block.to)] },
    Month: { progress: share(weekStart(firstWeek), (lastWeek - firstWeek + 1) * 7), words: [`Weeks ${firstWeek} to ${lastWeek}`] },
    Week: { progress: share(weekStart(week), 7), words: [`Week ${week} of ${weeks}`] },
    // The ride of the example, and its review.
    Session: { progress: 1, words: [] },
  };
  assert.ok(loopCopy.scopes.caption.includes(Days.withYear(day)), `${Days.withYear(day)} in "${loopCopy.scopes.caption}"`);
  for (const row of loopCopy.scopes.rows as { name: string; progress: number; example: string }[]) {
    assert.equal(row.progress, laps[row.name]?.progress, `the progress of ${row.name}`);
    for (const word of laps[row.name].words) assert.ok(row.example.toLowerCase().includes(word.toLowerCase()), `${word} in "${row.example}"`);
  }
});

test('each part that moves by itself has a button that pauses the motion: the first screen and the scopes', () => {
  const buttons = [...page.matchAll(/<button class="motion-toggle" type="button" data-motion-toggle hidden>/g)];
  const scopes = page.indexOf('<div class="scopes">');
  assert.equal(buttons.length, 2);
  assert.ok(buttons[0].index! < page.indexOf('id="agent"'));
  assert.ok(buttons[1].index! > scopes && buttons[1].index! < page.indexOf('<div class="scopes__track">'));
});

test('the second chat has the turns of the session document in their order: each sentence is in the document', () => {
  const rows: { speaker?: string; speech?: string }[] = copyOf('conversation').rows;
  const turns = rows.filter((row) => row.speech);
  assert.deepEqual(
    turns.map((turn) => turn.speaker),
    demo.review.discussion.map((turn) => (turn.speaker === 'User' ? 'user' : 'coach')),
  );
  turns.forEach((turn, index) => {
    for (const sentence of turn.speech!.match(/[^.?!]+[.?!]/g) ?? []) {
      assert.ok(demo.review.discussion[index].text.includes(sentence.trim().replace(/\.$/, '')), sentence);
    }
  });
});

test('the chats show their days, the weeks that the first one pushed, and the ride between them', () => {
  const copy = copyOf('conversation');
  const { pushed } = demo.monthReview;
  assert.ok(page.includes(`<p class="chat__speech">${Copy.fill(copy.earlier, { first: pushed.firstWeek, last: pushed.lastWeek, platform: pushed.platform })}</p>`));
  const days = [...page.matchAll(/<p class="chat__day label">([A-Z][a-z]{2} [A-Z][a-z]{2} \d+)/g)].map((match) => match[1]);
  const asTheFilesWrite = (date: string) => {
    const [weekday, day, month] = new Date(`${date}T00:00:00Z`).toUTCString().replace(',', '').split(' ');
    return `${weekday} ${month} ${Number(day)}`;
  };
  assert.deepEqual(days, [demo.monthReview.date, demo.review.date].map(asTheFilesWrite));
  assert.match(page, new RegExp(`<span class="label">${demo.review.rideDay}</span> ${copy.ride}`));
  const [earlier, review] = days.map((day) => day.replace(/^\w+ /, ''));
  const source = shownText(page.match(/<p class="conversation__source">([\s\S]*?)<\/p>/)![1]);
  assert.ok(source.includes(` ${earlier} and ${review}, ${demo.review.date.slice(0, 4)} `), source);
  assert.doesNotMatch(copy.source, /\d/);
});

test('a note of the chat on the platform has the name of the platform that the month review of the demo workspace pushed to: the copy types no name', () => {
  const notes: { platform?: unknown }[] = copyOf('conversation').rows.flatMap((row: { notes?: object[] }) => row.notes ?? []);
  const onThePlatform = notes.filter((note) => 'platform' in note);
  const shown = [...page.matchAll(/<span class="chat__place chat__place--platform">([^<]*)<\/span>/g)].map((match) => match[1]);
  assert.ok(onThePlatform.length >= 2);
  assert.deepEqual(onThePlatform.map((note) => note.platform), onThePlatform.map(() => true));
  assert.deepEqual(shown, onThePlatform.map(() => demo.monthReview.pushed.platform));
});

test('each row of work in the chat has the name of the coach and says how the coach works there', () => {
  const copy = copyOf('conversation');
  const shown = [...page.matchAll(new RegExp(`<span class="label">${copy.speakers.coach}</span> ([a-z ]+)\\s*</p>`, 'g'))].map((match) => match[1].trim());
  const work: string[] = copy.rows.flatMap((row: { work?: string }) => (row.work ? [copy.work[row.work]] : []));
  assert.ok(work.length > 0);
  assert.deepEqual(shown, work);
});

/** The section under the hood, and in it the pages of the tiers: each has its place in the order in which the digest lights the pages, and its path. */
const method = page.split('<section class="method"')[1].split('</section>')[0];
const pagesOf = (markup: string) => [...markup.matchAll(/ data-layer="([a-z]+)" style="--i:(-?\d+)" title="([^"]+)"/g)].map((match) => ({ look: match[1], place: Number(match[2]), path: match[3] }));

test('the pyramid under the hood has a page for the file of the plugin and for each Markdown file of the demo snapshot, by tier', () => {
  const [tip, context, base] = method.split('<div class="tier tier--').slice(1).map(pagesOf);
  const inContext = demo.files.filter((file) => /^context\/[^/]+$/.test(file.path));
  assert.deepEqual(tip, [{ look: 'persona', place: 0, path: copyOf('method').persona }]);
  assert.deepEqual(context.map((shown) => shown.path).sort(), inContext.map((file) => file.path).sort());
  assert.deepEqual(base.map((shown) => shown.path).sort(), demo.files.filter((file) => !inContext.includes(file)).map((file) => file.path).sort());
});

test('each page of the pyramid is lit by the layer that loads its file, and each layer counts its files', () => {
  const layers = new ContextLayers(demo.files, demo.study.id);
  const shown = pagesOf(method.split('<div class="tier tier--context')[1]);
  for (const file of demo.files) assert.equal(shown.find((candidate) => candidate.path === file.path)?.look, layers.layerOf(file) ?? 'disk', file.path);
  const lit = (look: string) => shown.filter((candidate) => candidate.look === look);
  assert.deepEqual(lit('need').map((candidate) => candidate.path), [demo.files.find((file) => file.id === demo.study.id)!.path]);
  assert.deepEqual(lit('start').map((candidate) => candidate.place), lit('start').map((_, place) => place));
  assert.match(method, new RegExp(`style="--count:${lit('start').length}"`));
  const numbers = [...method.matchAll(/<span class="layer__number">(\d+)<\/span>/g)].map((match) => Number(match[1]));
  assert.deepEqual(numbers, [lit('always').length + 1, lit('start').length, shown.length - lit('always').length]);
});

test('the digest lists the last ten sessions and the documents in work of its folders, and no study, record or page of a document', () => {
  const document = (path: string, status?: string) => ({ id: path.split('/').pop()!.replace(/\.md$/, ''), path, status, links: [], sections: [] });
  const sessions = Array.from({ length: 12 }, (_, index) => document(`coaching-sessions/2026/26${String(index + 1).padStart(2, '0')}01-review/26${String(index + 1).padStart(2, '0')}01-review.md`, 'concluded'));
  const listed = [
    document('dossiers/active/plan/plan.md', 'active'),
    document('dossiers/active/idea/idea.md', 'draft'),
    document('pins/learnings/2026/a.md', 'active'),
    document('dashboards/load/load.md', 'active'),
    document('toolbox/splitter/splitter.md', 'active'),
  ];
  const notListed = [
    document('dossiers/archive/old/old.md', 'closed'),
    document('dossiers/active/plan/docs/bike.md'),
    document('dossiers/active/plan/docs/run.md', 'active'),
    document('coaching-sessions/2026/261201-review/docs/notes.md', 'concluded'),
    document('pins/open-questions/2026/b.md', 'parked'),
    document('pins/open-questions/2026/c.md', 'promoted'),
    document('dashboards/load/views/chart.md'),
    document('dashboards/old/old.md', 'archived'),
    document('toolbox/old/old.md', 'archived'),
    document('records/2026/letter.md'),
    document('studies/2612_other/2612_other.md', 'active'),
    document('context/notes/more.md'),
  ];
  const always = [document('context/profile.md'), document('context/instructions.md')];
  const opened = document('studies/2612_question/2612_question.md', 'active');
  const files = [...always, ...sessions, ...listed, ...notListed, opened];
  const layers = new ContextLayers(files, opened.id);
  const of = (layer: string | undefined) => files.filter((file) => layers.layerOf(file) === layer).map((file) => file.id);
  assert.deepEqual(of('always'), always.map((file) => file.id));
  assert.deepEqual(of('start'), [...sessions.slice(2), ...listed].map((file) => file.id));
  assert.deepEqual(of('need'), [opened.id]);
  assert.deepEqual(of(undefined), [...sessions.slice(0, 2), ...notListed].map((file) => file.id));
  assert.equal(layers.count('start'), 15);
  assert.equal(layers.onDisk, files.length - always.length);
});

/** The section of the workspace, and in it the markup of the row of a file with its page and its arcs. */
const memory = page.split('<section class="memory"')[1].split('</section>')[0];
const fileMarkup = (id: string, section: string = memory) => section.split(` id="${WorkspaceTree.addressOf(id)}"`)[1].split('</svg>')[0];
/** The section of the workspace for a changed snapshot. */
function memoryWith(change: (data: DemoData) => void): string {
  const words = new Copy(SitePaths.content);
  const changed = structuredClone(demo);
  change(changed);
  return new Memory(words, changed, new Lanes(words)).render().text;
}

test('the tree of the workspace has a row for each Markdown file and a button for each folder that holds one', () => {
  const tree = new WorkspaceTree(demo.files, Memory.folders);
  for (const file of demo.files) assert.equal(memory.split(` id="${WorkspaceTree.addressOf(file.id)}"`).length - 1, 1, file.id);
  assert.equal(memory.split('class="tree__pick').length - 1, demo.files.length);
  const buttons = [...memory.matchAll(/<button class="tree__row tree__row--folder" type="button" aria-expanded="(true|false)" style="--depth:(\d)[^"]*" disabled( hidden)?>\s*([^<]+?) <span class="tree__note">(\d+)<span class="visually-hidden"> ([^<]+)<\/span>/g)];
  const folders = tree.rows.filter((row) => row.holds);
  assert.deepEqual(
    buttons.map((button) => [button[4], button[1], Number(button[2]), Number(button[5])]),
    folders.map((row) => [row.label, String(row.open), row.depth, row.holds]),
  );
  const copy = copyOf('memory').tree;
  for (const button of buttons) assert.equal(button[6], button[5] === '1' ? copy.holds.one : copy.holds.many);
  assert.ok(plain(memory).includes(Copy.fill(copy.note, { files: demo.files.length, folders: DemoSnapshot.folders.length })));
});

test('a row of the tree shows when its folders are open, and each row that shows has its own line', () => {
  const tree = new WorkspaceTree(demo.files, Memory.folders);
  const rows = [...memory.matchAll(/<(?:button|label|p) class="tree__row[^>]*? style="--depth:(\d)(?:;grid-row:(\d+);--i:(\d+))?"( disabled)?( hidden)?>/g)];
  assert.equal(rows.length, tree.rows.length);
  const shown = tree.shown;
  tree.rows.forEach((row, index) => {
    const [, depth, line, order, , hidden] = rows[index];
    const place = shown.indexOf(row);
    assert.equal(Number(depth), row.depth, row.label);
    assert.equal(hidden === undefined, place >= 0, row.label);
    if (place >= 0) assert.deepEqual([Number(line), Number(order)], [place + 1, place], row.label);
  });
  assert.match(memory, new RegExp(`style="--rows:${shown.length};`));
  assert.equal([...memory.matchAll(/<input class="tree__pick pick"[^>]* disabled hidden>/g)].length, tree.rows.filter((row) => row.file && !shown.includes(row)).length);
});

test('the section of the workspace is not built when the inbox of the snapshot holds a file, or when the record of its row keeps no original', () => {
  assert.throws(() => memoryWith((data) => (data.inbox = 1)), /^Error: The inbox of the demo workspace holds files\. Its row on the page says that it is empty\.$/);
  assert.throws(() => memoryWith((data) => (DemoSnapshot.file(data, Memory.filed).originals = [])), new RegExp(`^Error: The record "${Memory.filed}" keeps no original\\. The row of the inbox opens it\\.$`));
  assert.throws(() => memoryWith((data) => delete DemoSnapshot.file(data, Memory.filed).originals), /keeps no original/);
  assert.ok(memoryWith(() => {}).includes('class="tree__row tree__row--inbox"'));
});

test('the last row of the tree is the inbox: it says its state, and its link opens the row of the record that the coach filed', () => {
  const rows = [...memory.matchAll(/<(button|label|p) class="tree__row([^"]*)"[^>]*>\s*([^<]*?)\s*</g)];
  const [, tag, kind, label] = rows.at(-1)!;
  assert.deepEqual([tag, kind, label], ['p', ' tree__row--inbox', `${DemoSnapshot.inbox}/`]);
  const note = memory.split('class="tree__row tree__row--inbox"')[1].split('</p>')[0];
  const address = WorkspaceTree.addressOf(Memory.filed);
  const { state, filed } = copyOf('memory').tree.inbox;
  assert.ok(note.includes(`<span class="tree__note">${state} <a class="tree__link" data-opens="${address}">${filed}</a></span>`));
  assert.equal(memory.split(` id="${address}"`).length - 1, 1);
});

test('a record has a row for each original that it keeps below its own row, and its page names them', () => {
  const kept = demo.files.filter((record) => record.originals);
  assert.ok(kept.length >= 2 && kept.every((record) => record.path.startsWith('records/')));
  const { one, many } = copyOf('memory').original;
  for (const record of kept) {
    const originals = record.originals!;
    const [own, after] = memory.split(` id="${WorkspaceTree.addressOf(record.id)}"`)[1].split('</svg>');
    const rows = [...after.split(/<(?:input|button)\b/)[0].matchAll(/<p class="tree__row tree__row--plain" style="--depth:(\d)[^>]*>(.*?)<\/p>/g)];
    assert.deepEqual(rows.map((row) => plain(row[2])), originals, record.id);
    assert.ok(rows.every((row) => own.includes(`class="tree__row tree__row--file" for="${WorkspaceTree.addressOf(record.id)}" style="--depth:${row[1]}`)), record.id);
    assert.ok(plain(own).includes(`${originals.length === 1 ? one : many} ${originals.join(', ')}`), record.id);
  }
  assert.equal(memory.split('class="tree__row tree__row--plain"').length - 1, kept.reduce((sum, record) => sum + record.originals!.length, 0));
  assert.equal(memory.split('class="sheet__original"').length - 1, kept.length);
});

test('one file is open at first, and its page shows each property of its frontmatter by its type, and its text', () => {
  const file = DemoSnapshot.file(demo, Memory.opened);
  assert.ok(file.front && file.body);
  assert.equal(memory.split(' checked').length - 1, 1);
  const sheet = fileMarkup(file.id);
  assert.ok(sheet.includes(' checked>'));
  const front = parse(file.front) as Record<string, string | string[]>;
  const names = [...sheet.matchAll(/<dt>([^<]+)<\/dt>/g)].map((match) => match[1]);
  assert.deepEqual(names, Object.keys(front));
  assert.ok(sheet.includes(`<time datetime="${front.date}">`));
  assert.ok(sheet.includes(`<span class="props__status" data-status="${front.status}">${front.status}</span>`));
  for (const tag of front.tags) assert.ok(sheet.includes(`<li>${tag}</li>`), tag);
  const up = String(front.up).replace(/\[\[|\]\]/g, '');
  assert.ok(sheet.includes(`<a class="sheet__link" data-opens="${WorkspaceTree.addressOf(up)}">${up}</a>`));
  assert.ok(!plain(sheet).includes('[['));
  assert.ok(plain(sheet).includes(file.body));
});

test('the text of a pin is its paragraphs and its lists: a line that starts with "- " is an item, and another line goes on with the line before it', () => {
  assert.deepEqual(Memory.blocks('One line.'), ['One line.']);
  assert.deepEqual(Memory.blocks('A first\nline.\n- item one\n  goes on\n- item two\n\nA second paragraph.\n\n- alone'), ['A first line.', ['item one goes on', 'item two'], 'A second paragraph.', ['alone']]);
  const listed = demo.files.filter((file) => file.body?.includes('\n- '));
  assert.ok(listed.length >= 2);
  for (const file of listed) assert.ok(fileMarkup(file.id).includes('<ul class="sheet__text sheet__list"><li>'), file.id);
});

test('each link on a page of the workspace names the row of a file, and waits for the script', () => {
  assert.ok(!/<a [^>]*href=/.test(memory));
  const links = [...memory.matchAll(/<a class="sheet__link" data-opens="([^"]+)">([^<]+)<\/a>/g)];
  assert.ok(links.length > demo.files.length);
  for (const [, address, name] of links) {
    assert.equal(address, WorkspaceTree.addressOf(name));
    assert.equal(memory.split(` id="${address}"`).length - 1, 1, address);
  }
  const frontLinks = (file: { front?: string }) => Wikilink.all(file.front ?? '').map((link) => link.file);
  assert.equal(memory.split('<a class="sheet__link"').length - 1 >= demo.files.flatMap(frontLinks).length, true);
  for (const file of demo.files) for (const target of frontLinks(file)) assert.ok(fileMarkup(file.id).includes(`data-opens="${WorkspaceTree.addressOf(target)}"`), `${file.id}: ${target}`);
});

test('a wikilink with a heading or with a text is a link on the page of a file: it shows the text, or the file and the heading', () => {
  const pin = DemoSnapshot.file(demo, Memory.opened);
  const [target] = pin.links;
  const changed = memoryWith((data) => {
    const file = DemoSnapshot.file(data, pin.id);
    file.front = `${file.front}\nsee: "[[${target}|the plan]]"`;
    file.body = `Read [[${target}|the plan]] and [[${target}#Week 6]].`;
  });
  const sheet = fileMarkup(pin.id, changed);
  const link = (label: string) => `<a class="sheet__link" data-opens="${WorkspaceTree.addressOf(target)}">${label}</a>`;
  assert.ok(sheet.includes(`<dt>see</dt><dd>${link('the plan')}</dd>`));
  assert.ok(sheet.includes(`<p class="sheet__text">Read ${link('the plan')} and ${link(`${target} &gt; Week 6`)}.</p>`));
  assert.ok(!plain(sheet).includes('[['));
});

test('a page says what the coach reads of the file: its frontmatter, all of a file of context/, or that the file has no frontmatter', () => {
  const copy = copyOf('memory');
  for (const file of demo.files) {
    const sheet = plain(fileMarkup(file.id));
    const inContext = file.path.startsWith('context/');
    assert.equal(sheet.includes(copy.readers.always.label), inContext, file.path);
    assert.equal(sheet.includes(copy.readers.coach.label), !inContext && file.front !== undefined, file.path);
    assert.equal(sheet.includes(copy.plain), !inContext && file.front === undefined, file.path);
    assert.ok(sheet.includes(copy.readers.you.label), file.path);
    assert.equal(fileMarkup(file.id).includes('<dl class="props">'), file.front !== undefined, file.path);
  }
  assert.ok(demo.files.some((file) => !file.path.startsWith('context/') && file.front === undefined));
});

test('a page shows the text of a pin, or the title and the headings of the file, or the documents of a dossier', () => {
  const copy = copyOf('memory');
  const tree = new WorkspaceTree(demo.files, DemoSnapshot.folders);
  for (const file of demo.files) {
    const says = fileMarkup(file.id).split('sheet__part--you')[1];
    const parts = tree.partsOf(file);
    if (file.body !== undefined) for (const line of file.body.split('\n')) assert.ok(plain(says).includes(line.replace(/^- /, '').replace(/\[\[|\]\]/g, '')), `${file.path}: ${line}`);
    else if (file.title === undefined && parts.length) {
      assert.ok(says.includes(`<p class="sheet__title">${copy.contents}</p>`), file.path);
      for (const part of parts) assert.ok(says.includes(`data-opens="${WorkspaceTree.addressOf(part.id)}"`), part.path);
    } else {
      assert.ok(plain(says).includes(file.title ?? file.id), file.path);
      for (const heading of file.sections) assert.ok(plain(says).includes(heading), `${file.path}: ${heading}`);
    }
  }
  assert.ok(demo.files.some((file) => file.title === undefined && tree.partsOf(file).length === 0), 'a page without a title has the name of its file');
});

test('the open file has the arcs of the tree: to the files it links to, and from those to the files they link to', () => {
  const tree = new WorkspaceTree(demo.files, Memory.folders);
  const file = DemoSnapshot.file(demo, Memory.opened);
  const arcs = tree.arcsFrom(file);
  const drawn = fileMarkup(file.id).split('<svg class="tree__arcs"')[1];
  for (const hop of [1, 2]) {
    const ofHop = arcs.filter((arc) => arc.hop === hop);
    assert.ok(ofHop.length > 0 && ofHop.every((arc) => arc.from >= 0 && arc.to >= 0), `hop ${hop}`);
    assert.equal(drawn.split(`data-hop="${hop}" pathLength`).length - 1, ofHop.length, `hop ${hop}`);
  }
  const hidden = tree.rows.find((row) => row.file && !tree.shown.includes(row))!;
  assert.match(fileMarkup(hidden.file!.id), /<svg class="tree__arcs" width="\d+" aria-hidden="true">$/);
});

test('the platforms figure shows the ride and a sentence of the session document', () => {
  const figure = copyOf('data').figure;
  const file = DemoSnapshot.file(demo, demo.review.id);
  assert.ok(file.summary?.includes(figure.workspace.says));
  assert.equal(page.split('class="minutes__mark').length - 1, demo.review.minutes);
  const label = plain(page.split('<div class="flow__box">')[1].split('</p>')[0]);
  for (const part of [demo.review.rideDay, `${demo.review.minutes} min`, String(demo.review.load)]) assert.ok(label.includes(part), `${part} in "${label}"`);
});

test('a screen reader gets one sentence for the lines of the platforms figure, not the labels on them', () => {
  const figure = copyOf('data').figure;
  const flow = page.split('<div class="flow" data-figure>')[1].split('<p class="data__note">')[0];
  assert.ok(flow.replace(/\s+/g, ' ').includes(`<p class="visually-hidden">${figure.alt.replace(/\s+/g, ' ').trim()}</p>`));
  for (const labelled of ['<div class="pipe pipe--platform"', '<p class="flow__coach label"', '<div class="pipe pipe--workspace"']) {
    assert.ok(flow.includes(`${labelled} aria-hidden="true">`), labelled);
  }
});

test('the first screen has the platforms of the list in the first row of facts, one button and the text links', () => {
  const top = copyOf('top');
  const platforms = copyOf('data').platforms.names.join(', ');
  const facts = page.split('<ul class="top__facts">')[1].split('</ul>')[0];
  assert.deepEqual([...facts.matchAll(/<li>([^<]*)<\/li>/g)].map((match) => match[1]), top.facts.map((fact: string) => Copy.fill(fact, { platforms })));
  assert.ok(top.facts[0].includes('{platforms}'));
  const actions = page.split('<p class="top__actions">')[1].split('</p>')[0];
  assert.equal(actions.split('<a class="button"').length - 1, 1);
  const links = copyOf('site').links;
  assert.deepEqual(
    [...actions.matchAll(/<a class="link" href="([^"]+)">([^<]+)<\/a>/g)].map((match) => ({ label: match[2], address: match[1] })),
    top.actions.more.map((action: { label: string; link: string }) => ({ label: action.label, address: links[action.link] })),
  );
});

test('the list of the platforms ends open: its last item is the one of the copy that says that there are more', () => {
  const data = copyOf('data').platforms;
  const list = page.split('<ul class="flow__names">')[1].split('</ul>')[0];
  assert.deepEqual([...list.matchAll(/<li[^>]*>([^<]*)<\/li>/g)].map((match) => match[1]), [...data.names, data.more]);
});

test('the list of the platforms marks one platform: the one that the month review of the demo workspace pushed to', () => {
  const list = page.split('<ul class="flow__names">')[1].split('</ul>')[0];
  assert.equal(copyOf('data').platforms.current, demo.monthReview.pushed.platform);
  assert.deepEqual([...list.matchAll(/<li aria-current="true">([^<]*)<\/li>/g)].map((match) => match[1]), [demo.monthReview.pushed.platform]);
});

test('the lanes that Zato adds are the sections that follow, with the name of the lane as kicker', () => {
  const lanes: { id: string; name: string }[] = copyOf('coach').groups.flatMap((group: { lanes: object[] }) => group.lanes);
  const added = lanes.slice(1);
  const sections = [...page.matchAll(/<section class="[^"]*" id="([^"]+)"/g)].map((match) => match[1]);
  const first = sections.indexOf('coach') + 1;
  assert.deepEqual(sections.slice(first, first + added.length), added.map((lane) => lane.id));
  for (const lane of added) {
    const section = page.slice(page.indexOf(`id="${lane.id}"`));
    const kicker = section.match(/<p class="eyebrow label">(?:<svg[\s\S]*?<\/svg>)?([^<]+)<\/p>/)![1];
    assert.equal(kicker, lane.name);
    assert.ok(page.includes(`<a class="lane__to" href="#${lane.id}">`), lane.id);
  }
});

/** The markup of the section about the analysts. */
const tools = page.split('<section class="tools"')[1].split('</section>')[0];
const toolsCopy = copyOf('tools');

test('each prompt of the analysts is the prompt of the demo workspace, word for word', () => {
  const prompts = [...tools.matchAll(/<p class="case__prompt">([\s\S]*?)<\/p>/g)].map((match) => plain(match[1]));
  assert.deepEqual(prompts, [demo.study.prompt, demo.dashboard.prompt, demo.tool.prompt]);
  const folders = [...tools.matchAll(/<p class="case__kind label">[^<]*<span>([^<]+)<\/span>/g)].map((match) => match[1]);
  for (const folder of folders) assert.ok(demo.files.some((file) => file.path.startsWith(folder)), folder);
  assert.equal(folders.length, prompts.length);
});

test('the heading of the analysts says that they are beta', () => {
  assert.match(tools, new RegExp(`<h2 class="head__title">[^<]+<span class="head__tag label">${toolsCopy.beta}</span></h2>`));
});

/** The rows of the study by panel: the markup of each row before its tip, with the lowest value of the measure of the panel. */
function studyRows(): { min: number; rows: string[] }[] {
  return tools
    .split('class="dots__panel"')
    .slice(1)
    .map((panel, index) => ({
      min: Math.min(...demo.study.days.map((day) => day.values[index])),
      rows: panel
        .split('class="chart__hit dots__row"')
        .slice(1)
        .map((row) => row.split('class="tip"')[0]),
    }));
}

test('the study has one panel per measure and one row per type of day, with one dot per morning at its value', () => {
  const { days, metrics } = demo.study;
  const panels = studyRows();
  assert.equal(panels.length, metrics.length);
  panels.forEach((panel, index) => {
    assert.deepEqual(panel.rows.map((row) => row.match(/<b>([^<]+)<\/b>/)![1]), metrics[index].groups.map((group) => toolsCopy.study.groups[group.id]));
    panel.rows.forEach((row, place) => {
      const group = metrics[index].groups[place];
      const stacks = [...row.matchAll(/class="dots__stack" style="--at:(\d+)">((?:<i class="dots__dot" style="--i:\d+"><\/i>)+)/g)];
      const dots = stacks.flatMap((stack) => [...stack[2].matchAll(/--i:(\d+)/g)].map((dot) => ({ value: panel.min + Number(stack[1]), day: days[Number(dot[1])] })));
      assert.equal(dots.length, group.days, group.id);
      assert.equal(new Set(dots.map((dot) => dot.day.date)).size, dots.length, group.id);
      for (const dot of dots) assert.deepEqual([dot.day.group, dot.day.values[index]], [group.id, dot.value], dot.day.date);
    });
  });
});

/** The chart of the study, its finding and its table show a number with the decimals of the tables of the study. */
const signed = (value: number) => ChartParts.signed(value, 2);

test('each row of the study has its mean and the interval of the mean on the scale, the mean of the reference, and the difference in numbers', () => {
  const { metrics, reference } = demo.study;
  const { finding, range } = toolsCopy.study;
  studyRows().forEach((panel, index) => {
    const place = (value: number) => (value - panel.min).toFixed(2);
    const referenceMean = metrics[index].groups.find((group) => group.id === reference)!.mean.value;
    panel.rows.forEach((row, at) => {
      const group = metrics[index].groups[at];
      assert.ok(row.includes(`class="dots__mean" style="--at:${place(group.mean.value)}"`), group.id);
      assert.ok(row.includes(`class="dots__interval" style="--from:${place(group.mean.low)};--to:${place(group.mean.high)}"`), group.id);
      assert.ok(row.includes(`class="dots__reference" style="--at:${place(referenceMean)}"`), group.id);
      const [, strong, label] = row.match(/<span class="dots__difference( dots__difference--clear)?">([^<]+)<\/span>/)!;
      const { difference } = group;
      const numbers = difference && `${signed(difference.value)} (${Copy.fill(range, { low: signed(difference.low), high: signed(difference.high) })})`;
      assert.equal(label, numbers ?? toolsCopy.study.reference, group.id);
      assert.equal(Boolean(strong), metrics[index].id === finding.metric && group.id === finding.group, group.id);
    });
  });
});

test('the finding of the study says the numbers of its one clear difference', () => {
  const { finding } = toolsCopy.study;
  const difference = demo.study.metrics.find((metric) => metric.id === finding.metric)!.groups.find((group) => group.id === finding.group)!.difference!;
  const shown = plain(tools.match(/<p class="case__finding">([\s\S]*?)<\/p>/)![1]);
  assert.equal(shown, Copy.fill(finding.text, { lower: (-difference.value).toFixed(2), low: signed(difference.low), high: signed(difference.high) }).trim());
  assert.ok(difference.high < 0);
});

test('the dashboard shows one column per week, with every segment on one scale', () => {
  const columns = tools.split('class="chart__hit load__week').slice(1);
  assert.equal(columns.length, demo.dashboard.weeks.length);
  const scales = columns.flatMap((column, index) => {
    const week = demo.dashboard.weeks[index];
    const segments = [...column.split('class="tip"')[0].matchAll(/data-series="(\w+)" style="--v:([\d.]+)"/g)];
    assert.deepEqual(segments.map((segment) => segment[1]), LoadChart.series.filter((series) => week[series] > 0), week.week);
    return segments.map((segment) => week[segment[1] as (typeof LoadChart.series)[number]] / Number(segment[2]));
  });
  for (const scale of scales) assert.ok(Math.abs(scale / scales[0] - 1) < 0.02, scales.join(', '));
});

test('the numbers of each chart are in a table next to it, in a box that the keyboard gets to', () => {
  const tables = tools.split('<details class="chart-table">').slice(1).map((table) => table.split('</details>')[0]);
  assert.equal(tables.length, 2);
  for (const table of tables) assert.ok(table.includes(`<div class="chart-table__scroll" tabindex="0" role="region" aria-label="${toolsCopy.table}"><table>`));
  const cells = (table: string) => [...table.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((row) => [...row[1].matchAll(/<t[hd][^>]*>([^<]*)<\/t[hd]>/g)].map((cell) => cell[1]));
  const [study, load] = tables.map(cells);
  const copy = toolsCopy.study;
  const rowsOfStudy = demo.study.metrics.flatMap((metric) => [
    [`${copy.metrics[metric.id].name}, ${copy.metrics[metric.id].unit}`],
    ...metric.groups.map(({ id, days, mean, difference }) => [
      copy.groups[id],
      String(days),
      mean.value.toFixed(2),
      Copy.fill(copy.range, { low: mean.low.toFixed(2), high: mean.high.toFixed(2) }),
      difference ? signed(difference.value) : copy.reference,
      difference ? Copy.fill(copy.range, { low: signed(difference.low), high: signed(difference.high) }) : '',
    ]),
  ]);
  assert.deepEqual(study.slice(1), rowsOfStudy);
  assert.deepEqual(
    load.slice(1).map((row) => row.slice(1).map(Number)),
    demo.dashboard.weeks.map((week) => [...LoadChart.series.map((series) => week[series]), LoadChart.series.reduce((sum, series) => sum + week[series], 0)]),
  );
});

test('the finding of the tool is in the summary of its document', () => {
  const summary = DemoSnapshot.file(demo, demo.tool.id).summary;
  assert.ok(summary?.includes(copyOf('tools').tool.finding), summary);
});

test('the tool shows one row per segment of its sample swim', () => {
  const rows = [...tools.split('<table class="segments"')[1].split('</table>')[0].matchAll(/<tr style="--i:\d+">([\s\S]*?)<\/tr>/g)];
  const cells = rows.map((row) => [...row[1].matchAll(/<td>([^<]*)<\/td>/g)].map((cell) => cell[1]));
  assert.deepEqual(
    cells,
    demo.tool.segments.map((segment, index) => [String(index + 1), `${segment.distance}m`, segment.time, segment.pace]),
  );
});

test('the open source block shows each fact of its copy as a term and a value, and links to the repository', () => {
  const block = page.split('<section class="open-source"')[1].split('</section>')[0];
  const facts = [...block.matchAll(/<dt class="label">([^<]+)<\/dt><dd>([^<]+)<\/dd>/g)].map((match) => ({ term: plain(match[1]), value: plain(match[2]) }));
  assert.deepEqual(facts, copyOf('open-source').facts);
  assert.ok(block.includes(`href="${copyOf('site').links.repository}"`));
});

test('the start block shows each line of its copy as plain text, with a copy button that waits for the script and that a print leaves out', () => {
  const block = page.split('<section class="start"')[1].split('</section>')[0];
  const ways: { steps: StepCopy[] }[] = copyOf('start').ways;
  const values = Start.lineValues(new Copy(SitePaths.content));
  const lines = [...block.matchAll(/<code class="command__text" id="([^"]+)" data-copy-text>([\s\S]*?)<\/code><button class="command__copy label" type="button" aria-describedby="([^"]+)" data-copy data-done="[^"]+" hidden>/g)];
  assert.deepEqual(lines.map((line) => plain(line[2])), ways.flatMap((way) => way.steps.flatMap((step) => Start.typed(step, values) ?? [])));
  for (const line of lines) assert.equal(line[1], line[3]);
  assert.equal(block.split(' checked>').length - 1, 1);
  assert.match(styles, /@media print\{\.command__copy\{display:none\}\}/);
});

test('the radio group of the start block holds the radio button of each way with its label, and no way', () => {
  const block = page.split('<section class="start"')[1].split('</section>')[0];
  const ways: { id: string; title: string }[] = copyOf('start').ways;
  const group = block.split('role="radiogroup"')[1].split('</div>')[0];
  const tabs = [...group.matchAll(/<input class="ways__pick pick" type="radio" name="way" id="([^"]+)"(?: checked)?>\s*<label class="ways__tab label" for="([^"]+)">([^<]+)<\/label>/g)];
  assert.deepEqual(tabs.map((tab) => [tab[1], tab[2], plain(tab[3])]), ways.map((way) => [`way-${way.id}`, `way-${way.id}`, way.title]));
  assert.equal(block.split('type="radio"').length, tabs.length + 1);
  assert.equal(block.split('<div class="way">').length - 1, ways.length);
  assert.ok(!group.includes('class="way"'));
});

test('the lines to type name the plugin as the links of the site have it', () => {
  const block = plain(page.split('<section class="start"')[1].split('</section>')[0]);
  const links = copyOf('site').links;
  const plugin = links.repository.replace('https://github.com/', '');
  assert.match(plugin, /^[\w-]+\/[\w-]+$/);
  assert.ok(block.includes(plugin));
  assert.ok(!block.includes('{'));
});

test('the start block says how many full weeks of coaching the demo workspace holds, from its first session to its last', () => {
  const weeks = Math.floor((Date.parse(sessionDays.at(-1)!) - Date.parse(sessionDays[0])) / (7 * 86_400_000));
  const written = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][weeks];
  const lead: string = copyOf('start').lead;
  assert.ok(lead.includes(`after ${written} weeks of coaching`), `${written} weeks in "${lead}"`);
});

test('each question is a <details> with the id of its copy, and opens without the script', () => {
  const block = page.split('<section class="questions"')[1].split('</section>')[0];
  const items: { id: string; question: string }[] = copyOf('questions').items;
  const shown = block.split('<details class="qa"').slice(1);
  assert.equal(shown.length, items.length);
  shown.forEach((details, index) => {
    const item = items[index];
    assert.ok(details.startsWith(` id="q-${item.id}">`), item.id);
    assert.equal(plain(details.match(/<summary class="qa__question">([\s\S]*?)<\/summary>/)![1]), item.question);
    assert.ok(details.includes('<div class="qa__answer">'), item.id);
  });
});
