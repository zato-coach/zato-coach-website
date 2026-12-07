import { join } from 'node:path';
import { Screenshots, type Shooter, type Variant } from '../src/build/Screenshots.ts';
import { ServedSite, Viewport, type Engine } from '../src/build/ServedSite.ts';

// Usage: npm run shots -- [folder] [engines]
// `folder` gets one folder of pictures per engine. Without it: .shots.
// `engines` is a list with commas: chromium, firefox, webkit. Without it: chromium.
// Firefox and WebKit need `npx playwright install firefox webkit`, and on Linux `npx playwright install-deps`.
//
// Takes the page at each window size: with motion, with reduced motion and without the script.
// Reports requests to other hosts, errors of the page and sideways overflow, and exits with an error when there is one.
const folder = process.argv[2] ?? '.shots';
const engines = (process.argv[3] ?? 'chromium').split(',') as Engine[];
const motion: Variant = { name: 'motion', options: {} };
const calm: Variant = { name: 'calm', options: { reducedMotion: 'reduce' } };
const noScript: Variant = { name: 'noscript', options: { javaScriptEnabled: false } };
/** Shares of the way of a section into the window: the figure of the section above carries over. */
const carryShares = [0.25, 0.5, 0.75, 0.92];
/** Shares of the travel distance of the stage of the agent: each part of the setup, the setup complete, then the mark comes back. */
const agentShares = [0, 0.16, 0.4, 0.62, 0.74, 0.8, 0.86, 1];
/** Shares of the travel distance of the stage of the loop: every step, and the drawing between the steps. */
const lapShares = [0, 0.08, 0.3, 0.5, 0.58, 0.66, 0.78, 0.9, 1];
/** The sections with a tour of their own. The other sections are walked. */
const toured = ['top', 'agent', 'loop'];
/** The step of a walk in window heights. With motion the steps are short, so that the states of the graphics show. */
const walkStep = { motion: 0.5, still: 0.85 };

/** The page with motion: the first screen, the menu, the agent and the lap step by step, then every section in short steps. */
async function tour(shoot: Shooter): Promise<void> {
  await shoot.wait(480);
  await shoot.shoot('00-opening-lap-running');
  await shoot.wait(1700);
  await shoot.shoot('00-opening');
  await shoot.wait(2100);
  await shoot.shoot('00-opening-next-term');
  await shoot.openMenu();
  await shoot.shoot('00-menu');
  await shoot.closeMenu();
  await stage(shoot, '01-agent', '#agent', agentShares);
  await stage(shoot, '02-loop', '#loop', lapShares);
  await shoot.scrollTo('.scopes', 60);
  await shoot.shoot('02-scopes');
  await walkSections(shoot, walkStep.motion, toured);
}

/** A section with a stage: on its way into the window, then through its travel distance. */
async function stage(shoot: Shooter, name: string, section: string, shares: number[]): Promise<void> {
  for (const share of carryShares) {
    await shoot.scrollToCarry(section, share);
    await shoot.shoot(`${name}-carry-${share.toFixed(2)}`);
  }
  for (const share of shares) {
    await shoot.scrollToStage(section, share);
    await shoot.shoot(`${name}-${share.toFixed(2)}`);
  }
}

/** The page at rest: every section in long steps, then the whole page, then the whole page with every table and answer open. */
async function stills(shoot: Shooter): Promise<void> {
  await shoot.wait(600);
  await walkSections(shoot, walkStep.still, []);
  await shoot.shoot('page', true);
  await shoot.openDetails();
  await shoot.shoot('page-open', true);
}

async function walkSections(shoot: Shooter, step: number, skip: string[]): Promise<void> {
  const sections = await shoot.sections();
  for (const [index, id] of sections.entries()) {
    if (!skip.includes(id)) await shoot.walk(`#${id}`, `${String(index).padStart(2, '0')}-${id}`, step);
  }
  await shoot.walk('body > footer', `${sections.length}-footer`, step);
}

const site = await ServedSite.open();
const problems: string[] = [];
for (const engine of engines) {
  const browser = await site.launch(engine);
  const shots = new Screenshots(site.url, browser, join(folder, engine));
  for (const viewport of Viewport.all) {
    problems.push(...(await shots.session(viewport, motion, tour)));
    problems.push(...(await shots.session(viewport, calm, stills)));
    problems.push(...(await shots.session(viewport, noScript, stills)));
  }
  await browser.close();
}
await site.close();
console.log(`Screenshots in ${folder}/, one folder per engine: ${engines.join(', ')}`);
console.log(problems.length ? `Problems:\n${problems.join('\n')}` : 'No request left the site. No page error. No sideways overflow.');
if (problems.length) process.exitCode = 1;
