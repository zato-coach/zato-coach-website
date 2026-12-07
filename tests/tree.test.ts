import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DemoSnapshot, type DemoFile } from '../src/build/DemoSnapshot.ts';
import { DemoWorkspace } from '../src/build/DemoWorkspace.ts';
import { html } from '../src/build/Html.ts';
import { SitePaths } from '../src/build/SiteBuilder.ts';
import { Wikilink } from '../src/build/Wikilink.ts';
import { TreeArcs } from '../src/lib/TreeArcs.ts';
import { Memory } from '../src/page/Memory.ts';
import { Properties } from '../src/page/Properties.ts';
import { WorkspaceTree } from '../src/page/WorkspaceTree.ts';
import { scratchFolder } from './built.ts';

const file = (path: string, links: string[] = []): DemoFile => ({ id: path.split('/').pop()!.replace(/\.md$/, ''), path, links, sections: [] });

/** A workspace with the kinds of folders that the tree has rules for. */
const sample = [
  file('context/profile.md', ['plan']),
  file('coaching-sessions/2026/s1/s1.md', ['plan', 'p1']),
  file('coaching-sessions/2026/s2/s2.md', ['s1']),
  file('dossiers/active/plan/docs/bike.md', ['plan', 'p2']),
  file('dossiers/active/plan/plan.md'),
  file('dossiers/active/rehab/rehab.md'),
  file('pins/directives/2026/p1.md', ['s1']),
  file('pins/open-questions/2026/p2.md', ['s2']),
  file('toolbox/splitter/splitter.md'),
];
const sampleFolders = ['context', 'coaching-sessions', 'dossiers', 'pins', 'toolbox'];
/** The sample tree with all folders closed, then with these folders and the folders they are in open. */
const sampleTree = (...open: string[]) => {
  const tree = new WorkspaceTree(sample, sampleFolders, []);
  for (const row of tree.rows) row.open = open.some((path) => row.path !== undefined && path.startsWith(row.path));
  return tree;
};
const labels = (tree: WorkspaceTree) => tree.shown.map((row) => `${'  '.repeat(row.depth)}${row.label}`);

test('the tree has a row for each folder and each file: the folders of a folder first, then its files', () => {
  assert.deepEqual(labels(sampleTree('dossiers/active/plan/docs/', 'pins/directives/2026/', 'pins/open-questions/2026/', 'coaching-sessions/2026/', 'context/', 'toolbox/')), [
    'context/',
    '  profile.md',
    'coaching-sessions/2026/',
    '  s1/',
    '  s2/',
    'dossiers/active/',
    '  plan/',
    '    docs/',
    '      bike.md',
    '    plan.md',
    '  rehab/',
    'pins/',
    '  directives/2026/',
    '    p1.md',
    '  open-questions/2026/',
    '    p2.md',
    'toolbox/',
    '  splitter/',
  ]);
});

test('a folder that holds nothing but one folder shares its row, and a folder that holds nothing but its own document is the row of the document', () => {
  const tree = sampleTree();
  const row = (label: string) => tree.rows.find((candidate) => candidate.label === label)!;
  assert.equal(row('coaching-sessions/2026/').path, 'coaching-sessions/2026/');
  assert.equal(row('directives/2026/').parent, row('pins/'));
  assert.equal(row('s1/').file?.id, 's1');
  assert.equal(row('s1/').path, undefined);
  assert.equal(row('toolbox/').file, undefined);
  assert.equal(row('splitter/').parent, row('toolbox/'));
  assert.equal(row('plan/').file, undefined);
});

test('below the row of a record is one row for each original that it keeps: it has a label and no more', () => {
  const record = { ...file('records/2026/letter.md'), originals: ['letter.pdf', 'letter/scan.jpg'] };
  const tree = new WorkspaceTree([record, file('records/2026/note.md')], ['records'], ['records/2026/']);
  assert.deepEqual(labels(tree), ['records/2026/', '  letter.md', '  letter.pdf', '  letter/scan.jpg', '  note.md']);
  const [folder, , ...originals] = tree.rows;
  assert.deepEqual(originals.slice(0, 2), [
    { label: 'letter.pdf', depth: 1, parent: folder },
    { label: 'letter/scan.jpg', depth: 1, parent: folder },
  ]);
  assert.equal(folder.holds, 2);
  folder.open = false;
  assert.deepEqual(labels(tree), ['records/2026/']);
});

test('a top folder without a Markdown file has a row that holds nothing', () => {
  const tree = new WorkspaceTree(sample, [...sampleFolders, 'inbox'], []);
  const last = tree.rows.at(-1)!;
  assert.deepEqual([last.label, last.path, last.holds, last.depth, last.file], ['inbox/', 'inbox/', 0, 0, undefined]);
  assert.equal(tree.shown.at(-1), last);
});

test('a record keeps the file of its name next to it, or the files of the folder of its name', () => {
  const files = [
    'records/2026/260601-blood-panel.md',
    'records/2026/260601-blood-panel.pdf',
    'records/2026/260601-blood-panel-recheck.pdf',
    'records/2026/260914-physio-assessment.md',
    'records/2026/260914-physio-assessment/260914-letter.pdf',
    'records/2026/260914-physio-assessment/260914-gait-video.mp4',
    'records/2026/261001-note.md',
    'records/2025/260601-blood-panel.pdf',
  ];
  assert.deepEqual(DemoWorkspace.originalsOf(files[0], files), ['260601-blood-panel.pdf']);
  assert.deepEqual(DemoWorkspace.originalsOf(files[3], files), ['260914-physio-assessment/260914-letter.pdf', '260914-physio-assessment/260914-gait-video.mp4']);
  assert.deepEqual(DemoWorkspace.originalsOf(files[6], files), []);
});

test('the items of a folder are the files and the folders directly in it, without dotfiles', () => {
  assert.deepEqual(DemoWorkspace.itemsOf('inbox', ['inbox/.gitkeep', 'records/2026/a.md']), []);
  assert.deepEqual(DemoWorkspace.itemsOf('inbox', ['inbox/.gitkeep', 'inbox/letter.pdf', 'inbox/history/a.pdf', 'inbox/history/b.pdf', 'inbox-old/c.pdf']), ['letter.pdf', 'history']);
});

/** A small workspace: the text of each file by its path. */
const sampleTexts: Record<string, string> = {
  'README.md': '# Readme\n',
  'notes/outside.md': '# Outside\n',
  'context/profile.md': '# Profile\n\nSee [[plan]], [[plan|the plan]], [[profile]] and [[nowhere]].\n\n## Now\n\n## Then\n',
  'dossiers/active/plan/plan.md': '---\ntitle: The plan\nstatus: active\nsummary: |\n  Two\n  lines.\n---\n# Contents\n',
  'dossiers/active/plan/docs/bike.md': '---\nup: "[[plan]]"\n---\n# Contents\n\n[[profile#Now]]\n',
  'dossiers/active/plan/attachments/chart.png': '',
  'pins/learnings/2026/a.md': '---\ntitle: A\n---\nOne line.\n- 2026-01-02 parked ([[plan]]).\n',
  'records/2026/letter.md': '# Letter\n',
  'records/2026/letter.pdf': '',
  'records/2026/letter/notes.md': '# Notes\n',
};
const sampleFiles = (texts: Record<string, string>) => DemoWorkspace.markdown(Object.keys(texts).reverse(), (path) => texts[path]);

test('the snapshot keeps the Markdown files of the folders of a workspace, folder by folder: a file outside of them or of another type is none', () => {
  assert.deepEqual(
    sampleFiles(sampleTexts).map((kept) => kept.path),
    ['context/profile.md', 'dossiers/active/plan/docs/bike.md', 'dossiers/active/plan/plan.md', 'pins/learnings/2026/a.md', 'records/2026/letter.md', 'records/2026/letter/notes.md'],
  );
});

test('the snapshot keeps of a file its frontmatter, its title, its headings and its links: a link is to another file of the snapshot', () => {
  const [profile, bike, plan, pin, letter, notes] = sampleFiles(sampleTexts);
  assert.deepEqual(profile, { id: 'profile', path: 'context/profile.md', title: 'Profile', status: undefined, summary: undefined, links: ['plan'], front: undefined, sections: ['Now', 'Then'], body: undefined });
  assert.deepEqual([plan.title, plan.status, plan.summary, plan.front], ['The plan', 'active', 'Two lines.', 'title: The plan\nstatus: active\nsummary: |\n  Two\n  lines.']);
  assert.deepEqual([bike.title, bike.links, bike.front], [undefined, ['plan', 'profile'], 'up: "[[plan]]"']);
  assert.deepEqual([pin.title, pin.body, pin.links], ['A', 'One line.\n- 2026-01-02 parked ([[plan]]).', ['plan']]);
  assert.deepEqual([letter.originals, notes.originals], [['letter.pdf', 'letter/notes.md'], undefined]);
});

test('the snapshot is not taken when a file starts as a frontmatter does and has none that the page can read', () => {
  const withProfile = (text: string) => () => sampleFiles({ ...sampleTexts, 'context/profile.md': text });
  assert.throws(withProfile('---\r\ntitle: Profile\r\n---\r\n# Profile\r\n'), /The frontmatter of context\/profile\.md/);
  assert.throws(withProfile('---\ntitle: Profile\n'), /The frontmatter of context\/profile\.md/);
  assert.throws(withProfile('---\ntitle: [Profile\n---\n'), /The frontmatter of context\/profile\.md is no valid YAML/);
  assert.throws(withProfile('---\n\n---\n# Profile\n'), /The frontmatter of context\/profile\.md is empty, or/);
  assert.throws(withProfile('---\n- Profile\n---\n'), /The frontmatter of context\/profile\.md is empty, or/);
});

test('the snapshot is not taken when a Markdown file keeps a file as a record does and is not directly in a folder of records/', () => {
  const deeper = { 'records/2026/lab/panel.md': '# Panel\n', 'records/2026/lab/panel.pdf': '' };
  assert.throws(() => sampleFiles({ ...sampleTexts, ...deeper }), /records\/2026\/lab\/panel\.md keeps panel\.pdf/);
});

test('the snapshot reads the actions of a session document that are done, up to the next section or the end of the file', () => {
  const actions = '## Actions Taken\n- [x] Pinned the question.\n- [ ] Asked the physio.\n- [x] Pushed the plan\n  of the next week.';
  const done = ['Pinned the question.', 'Pushed the plan of the next week.'];
  for (const after of ['', '\n', '\n\n## Follow-up\n- [x] Not an action.\n', '\n<!-- a note -->\n']) {
    assert.deepEqual(DemoWorkspace.actions(`# Review\n\n${actions}${after}`), done, JSON.stringify(after));
  }
  assert.throws(() => DemoWorkspace.actions('# Review\n\n## Notes\n- [x] Pinned.\n'), /does not have the section "Actions Taken"/);
});

test('the snapshot command says why it stops without a stack trace, and leaves the snapshot as it is', () => {
  const noCheckout = scratchFolder();
  const snapshot = readFileSync(SitePaths.demo, 'utf8');
  const run = spawnSync(process.execPath, ['scripts/snapshot.ts', noCheckout], { encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.equal(run.stdout, '');
  assert.match(run.stderr, /^Command failed: git /m);
  assert.doesNotMatch(run.stderr, /^\s+at |node:internal|file:\/\//m);
  assert.equal(readFileSync(SitePaths.demo, 'utf8'), snapshot);
});

const loadWeek = { week: '2026-09-07', swim: 63, bike: 221, run: 206, strength: 0 };
const loadFile = 'dashboards/load/data/load.json';
const weeklyLoad = (data: unknown) => DemoWorkspace.weeklyLoad(JSON.stringify(data), loadFile);

test('the snapshot keeps of the dashboard data the name of its measure, and of each week its first day and the load of each sport', () => {
  assert.deepEqual(weeklyLoad({ generated: '2026-11-30', metric: 'Load', weeks: [{ ...loadWeek, note: 'private' }] }), { metric: 'Load', weeks: [loadWeek] });
});

test('the snapshot is not taken when the dashboard data has no measure or no week, or when a week has no first day or no number for a sport', () => {
  const stops = (data: unknown, message: RegExp) => assert.throws(() => weeklyLoad(data), message);
  stops({ weeks: [loadWeek] }, /The dashboard data dashboards\/load\/data\/load\.json does not name its measure/);
  stops({ metric: 'Load' }, /load\.json has no weeks/);
  stops({ metric: 'Load', weeks: [] }, /load\.json has no weeks/);
  stops({ metric: 'Load', weeks: [loadWeek, { ...loadWeek, week: 'Sep 14' }] }, /Week 2 of the dashboard data dashboards\/load\/data\/load\.json does not name its first day \(week\): "Sep 14"/);
  stops({ metric: 'Load', weeks: [{ ...loadWeek, run: '206' }] }, /Week 1 of the dashboard data .+ has no number for run: "206"/);
  stops({ metric: 'Load', weeks: [{ week: loadWeek.week, swim: 63, bike: 221, run: 206 }] }, /Week 1 .+ has no number for strength/);
  stops({ metric: 'Load', weeks: [null] }, /Week 1 .+ does not name its first day/);
});

test('a folder row says how many Markdown files the folder holds, at any depth', () => {
  const holds = Object.fromEntries(sampleTree().rows.filter((row) => row.path).map((row) => [row.path, row.holds]));
  assert.deepEqual(holds, {
    'context/': 1,
    'coaching-sessions/2026/': 2,
    'dossiers/active/': 3,
    'dossiers/active/plan/': 2,
    'dossiers/active/plan/docs/': 1,
    'pins/': 2,
    'pins/directives/2026/': 1,
    'pins/open-questions/2026/': 1,
    'toolbox/': 1,
  });
});

test('a folder that is open at first opens the folders it is in, and a folder that the tree does not have is an error', () => {
  const tree = new WorkspaceTree(sample, sampleFolders, ['pins/open-questions/2026/']);
  assert.deepEqual(labels(tree), ['context/', 'coaching-sessions/2026/', 'dossiers/active/', 'pins/', '  directives/2026/', '  open-questions/2026/', '    p2.md', 'toolbox/']);
  assert.throws(() => new WorkspaceTree(sample, sampleFolders, ['pins/open-questions/2027/']), /no folder "pins\/open-questions\/2027\/"/);
});

test('two files with the same address on the page are an error', () => {
  assert.equal(WorkspaceTree.addressOf('1_Coaching Log'), 'open-1_Coaching-Log');
  assert.throws(() => new WorkspaceTree([file('context/a b.md'), file('context/a-b.md')], ['context'], []), /Two files of the workspace have the address "open-a-b"/);
});

test('the arcs go from the open file to the files it links to, and from those to the files they link to', () => {
  const tree = sampleTree('coaching-sessions/2026/', 'dossiers/active/plan/docs/', 'pins/directives/2026/', 'pins/open-questions/2026/');
  const rows = labels(tree).map((label) => label.trim());
  const arcs = (id: string) => tree.arcsFrom(sample.find((candidate) => candidate.id === id)!).map((arc) => `${rows[arc.from]} > ${rows[arc.to]} (${arc.hop})`);
  assert.deepEqual(arcs('p2'), ['p2.md > s2/ (1)', 's2/ > s1/ (2)']);
  assert.deepEqual(arcs('s1'), ['s1/ > plan.md (1)', 's1/ > p1.md (1)']);
  assert.deepEqual(arcs('bike'), ['bike.md > plan.md (1)', 'bike.md > p2.md (1)', 'p2.md > s2/ (2)']);
});

test('an arc ends at the row that shows the file: a file in a closed folder is at the row of the folder', () => {
  const tree = sampleTree('coaching-sessions/2026/');
  const rows = labels(tree).map((label) => label.trim());
  const arcs = (id: string) => tree.arcsFrom(sample.find((candidate) => candidate.id === id)!).map((arc) => `${rows[arc.from]} > ${rows[arc.to]} (${arc.hop})`);
  assert.deepEqual(arcs('s1'), ['s1/ > dossiers/active/ (1)', 's1/ > pins/ (1)']);
  assert.deepEqual(arcs('p2'), ['pins/ > s2/ (1)', 's2/ > s1/ (2)']);
  assert.deepEqual(arcs('bike'), ['dossiers/active/ > pins/ (1)', 'pins/ > s2/ (2)']);
});

test('no arc goes to the row of the open file, to the row it starts at or to a row that a first arc ends at, and no arc is there twice', () => {
  const links: Record<string, string[]> = { a: ['b', 'c', 'c'], b: ['a', 'c', 'd', 'd', 'e'], c: ['d', 'f'], d: [], e: [], f: [] };
  const rowOf = (id: string) => ({ a: 0, b: 1, c: 2, d: 3, e: 1, f: 0 })[id]!;
  assert.deepEqual(TreeArcs.from('a', (id) => links[id], rowOf), [
    { from: 0, to: 1, hop: 1 },
    { from: 0, to: 2, hop: 1 },
    { from: 1, to: 3, hop: 2 },
    { from: 2, to: 3, hop: 2 },
  ]);
});

test('the picture of the arcs has a curve for each arc, and a dot on the row of the open file and on each row that an arc ends at', () => {
  const picture = new TreeArcs(24).markup([
    { from: 2, to: 0, hop: 1 },
    { from: 0, to: 5, hop: 2 },
    { from: 0, to: 6, hop: 2 },
  ]);
  const curves = [...picture.matchAll(/<path class="tree__arc" data-hop="(\d)" pathLength="1" d="M([\d.]+) (\d+)C[\d.-]+ \d+ [\d.-]+ (\d+) \2 \4"\/>/g)];
  const dots = [...picture.matchAll(/<circle class="tree__end" data-hop="(\d)" cx="([\d.]+)" cy="(\d+)" r="[\d.]+"\/>/g)];
  assert.deepEqual(
    curves.map((curve) => [curve[1], curve[3], curve[4]].map(Number)),
    [
      [1, 60, 12],
      [2, 12, 132],
      [2, 12, 156],
    ],
  );
  assert.deepEqual(
    dots.map((dot) => [dot[1], dot[3]].map(Number)),
    [
      [0, 60],
      [1, 12],
      [2, 132],
      [2, 156],
    ],
  );
  assert.equal(new Set([...curves, ...dots].map((part) => part[2])).size, 1);
  assert.equal(new TreeArcs(24).markup([]), '');
});

const demo = DemoSnapshot.load(SitePaths.demo);
const demoTree = new WorkspaceTree(demo.files, Memory.folders);

test('the tree of the demo workspace has one file row for each Markdown file of the snapshot', () => {
  const files = demoTree.rows.flatMap((row) => (row.file ? [row.file.id] : []));
  assert.deepEqual([...files].sort(), demo.files.map((file) => file.id).sort());
  const top = demoTree.rows.filter((row) => row.depth === 0);
  assert.deepEqual(top.map((row) => row.label.split('/')[0]), Memory.folders);
  assert.equal(top.reduce((sum, row) => sum + (row.holds ?? 0), 0), demo.files.length);
});

test('the last row of the tree of the demo workspace is the inbox, and the originals of each record are the rows below it', () => {
  assert.deepEqual([demoTree.rows.at(-1)!.path, demoTree.rows.at(-1)!.holds], [`${DemoSnapshot.inbox}/`, 0]);
  const records = demoTree.rows.filter((row) => row.file?.originals);
  assert.ok(records.length >= 2);
  for (const row of records) {
    const originals = row.file!.originals!;
    const below = demoTree.rows.slice(demoTree.rows.indexOf(row) + 1).slice(0, originals.length);
    assert.deepEqual(below, originals.map((label) => ({ label, depth: row.depth, parent: row.parent })), row.label);
  }
});

test('the pins of the demo workspace are under one row, with one row for each category below it', () => {
  const pins = demoTree.rows.find((row) => row.path === 'pins/')!;
  const below = demoTree.rows.filter((row) => row.parent === pins);
  assert.deepEqual(below.map((row) => row.label), ['directives/2026/', 'learnings/2026/', 'open-questions/2026/']);
  assert.ok(below.every((row) => row.depth === 1 && row.file === undefined));
});

test('at first two or three of the top folders are open, and they show the open file with each row that its arcs go to', () => {
  const open = demoTree.rows.filter((row) => row.open);
  const top = open.filter((row) => row.depth === 0);
  assert.ok(top.length >= 2 && top.length <= 3, `${top.length} top folders are open`);
  assert.deepEqual([...new Set(WorkspaceTree.openAtFirst.map((path) => path.split('/')[0]))], top.map((row) => row.path!.split('/')[0]));
  const opened = DemoSnapshot.file(demo, Memory.opened);
  const shown = demoTree.shown;
  assert.ok(shown.some((row) => row.file === opened), 'the open file shows');
  const arcs = demoTree.arcsFrom(opened);
  assert.ok(arcs.some((arc) => arc.hop === 1) && arcs.some((arc) => arc.hop === 2), 'arcs of both kinds');
  const ends = arcs.map((arc) => shown[arc.to]);
  assert.ok(ends.every((row) => row.depth > 0), 'no arc ends at a closed top folder');
});

test('a wikilink names a file, and it can name a heading of the file and the text that it shows', () => {
  const pieces = (text: string) => Wikilink.pieces(text).map((piece) => (typeof piece === 'string' ? piece : [piece.file, piece.label]));
  assert.deepEqual(pieces('See [[plan]], [[plan|the plan]] and [[profile#Now]].'), ['See ', ['plan', 'plan'], ', ', ['plan', 'the plan'], ' and ', ['profile', 'profile > Now'], '.']);
  assert.deepEqual(pieces('[[plan#Week 6|week 6]]'), ['', ['plan', 'week 6'], '']);
  assert.deepEqual(pieces('No link: [[plan] and [[]] and [[#Now]].'), ['No link: [[plan] and [[]] and [[#Now]].']);
  assert.deepEqual(Wikilink.all('[[a]], [[b|B]] and [[a#c]]').map((link) => link.file), ['a', 'b', 'a']);
  assert.equal(Wikilink.whole('[[plan|the plan]]')?.label, 'the plan');
  assert.equal(Wikilink.whole('See [[plan]]'), undefined);
  assert.equal(Wikilink.whole('[[plan]] and [[bike]]'), undefined);
});

const front = ['title: "Does it drift?"', 'date: 2026-11-19', 'status: active', 'up: "[[s1]]"', 'tags: [bike, pacing]', 'related:', '  - "[[plan]]"', '  - "[[gone]]"', '  - "[[plan#Week 6]]"', '  - "[[plan|the plan]]"', 'summary: |', '  Two lines', '  of text.', 'period: 2026-autumn'].join('\n');
const linkTo = (id: string, label: string) => (id === 'gone' ? html`${label}` : html`<a href="#${id}">${label}</a>`);

test('a property has the name that the file gives it, and its value by its type', () => {
  const rows = [...new Properties(front, linkTo).render().text.matchAll(/<div class="props__row"><dt>([^<]+)<\/dt><dd>(.*?)<\/dd><\/div>/g)].map((match) => [match[1], match[2]]);
  assert.deepEqual(rows, [
    ['title', 'Does it drift?'],
    ['date', '<time datetime="2026-11-19">Nov 19, 2026</time>'],
    ['status', '<span class="props__status" data-status="active">active</span>'],
    ['up', '<a href="#s1">s1</a>'],
    ['tags', '<ul class="props__tags"><li>bike</li><li>pacing</li></ul>'],
    ['related', '<ul class="props__links"><li><a href="#plan">plan</a></li><li>gone</li><li><a href="#plan">plan &gt; Week 6</a></li><li><a href="#plan">the plan</a></li></ul>'],
    ['summary', 'Two lines of text.'],
    ['period', '2026-autumn'],
  ]);
});
