import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { parse } from 'yaml';
import { SitePaths } from '../src/build/SiteBuilder.ts';
import { out } from './built.ts';
import { copyOf, strings } from './inputs.ts';

test('the deploy workflow runs its jobs in the public repository only: it builds for a publish, and no step for Pages comes before that build', () => {
  const { build, deploy } = parse(readFileSync('.github/workflows/deploy.yml', 'utf8')).jobs;
  const steps: { run?: string; uses?: string }[] = build.steps;
  const at = steps.findIndex((step) => step.run?.startsWith('npm run build'));
  assert.match(steps[at].run!, / -- --publish$/);
  assert.ok(steps.slice(0, at).every((step) => !step.uses?.includes('pages')));
  assert.equal(deploy.needs, 'build');
  const inPublicRepository = "github.repository == 'zato-coach/zato-coach-website'";
  assert.deepEqual([build.if, deploy.if], [inPublicRepository, `${inPublicRepository} && github.ref == 'refs/heads/main'`]);
});

test('the check runs for a pull request and for each push to main, and each workflow names its actions by their commits', () => {
  const folder = '.github/workflows';
  const workflows = readdirSync(folder).map((name) => parse(readFileSync(join(folder, name), 'utf8')));
  const check = workflows.find((workflow) => workflow.name === 'Check');
  assert.deepEqual(Object.keys(check.on), ['pull_request', 'push']);
  assert.deepEqual(check.on.push.branches, ['main']);
  const actions: string[] = workflows.flatMap((workflow) => Object.values<{ steps: { uses?: string }[] }>(workflow.jobs).flatMap((job) => job.steps.flatMap((step) => step.uses ?? [])));
  assert.ok(actions.length >= 5);
  for (const action of actions) assert.match(action, /^[\w.-]+\/[\w.\/-]+@[0-9a-f]{40}$/);
});

/** The texts of a copy file that the style rules read. The text of a legal page is no prose of the site: the rules do not read it. */
function prose(name: string, copy: any): string[] {
  return strings(name === 'legal' ? { ...copy, pages: copy.pages.map((page: object) => ({ ...page, body: undefined })) } : copy);
}

test('the copy has no dash as punctuation and none of the phrases the style rules name: the rules do not read the text of a legal page', () => {
  const banned = [/[–—]/, /dive into/i, /leverag/i, /seamless/i, /comprehensive/i, /robust/i, /important to note/i, /let's explore/i];
  const faults = (texts: string[]) => texts.flatMap((text) => banned.filter((pattern) => pattern.test(text)).map((pattern) => `${pattern}: ${text}`));
  const names = readdirSync(SitePaths.content).map((name) => name.replace('.yaml', ''));
  assert.deepEqual(faults(names.flatMap((name) => prose(name, copyOf(name)))), []);
  const legal = copyOf('legal');
  legal.pages[0].body = [{ heading: 'Hours – contact' }, 'Mo–Fr, 9–17 Uhr. A comprehensive notice.'];
  assert.deepEqual(faults(prose('legal', legal)), []);
  legal.pages[0].description = 'Impressum – Zato';
  assert.deepEqual(faults(prose('legal', legal)), ['/[–—]/: Impressum – Zato']);
  assert.deepEqual(faults(prose('top', { lead: 'A seamless coach.' })), ['/seamless/i: A seamless coach.']);
});

test('no copy file, no demo snapshot and no text file of the built site names a private repository', () => {
  const privateRepository = /[\w.-]+\/[\w.-]+-private\b/;
  const textFile = /\.(html|txt|css|js|json|svg|xml|webmanifest)$/;
  const files = [
    ...readdirSync(SitePaths.content).map((name) => join(SitePaths.content, name)),
    SitePaths.demo,
    ...readdirSync(out, { recursive: true, encoding: 'utf8' }).filter((name) => textFile.test(name)).map((name) => join(out, name)),
  ];
  assert.ok(files.some((file) => file.endsWith('llms.txt')));
  const faults = files.flatMap((file) => readFileSync(file, 'utf8').match(privateRepository)?.map((found) => `${file}: ${found}`) ?? []);
  assert.deepEqual(faults, []);
  assert.match('https://github.com/zato-coach/zato-coach-plugin-private', privateRepository);
});
