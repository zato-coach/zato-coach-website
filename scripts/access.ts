import { AccessChecks } from '../src/build/AccessChecks.ts';
import { ServedSite, Viewport } from '../src/build/ServedSite.ts';

// Runs the checks of `AccessChecks` at two window sizes, the reflow check and the check with larger text.
// Prints one line per finding and exits with an error when there is one.
const site = await ServedSite.open();
const checks = new AccessChecks(site.url, await site.launch());
const found: string[] = [];
for (const viewport of Viewport.main) {
  found.push(...(await checks.contrast(viewport)));
  found.push(...(await checks.targets(viewport)));
  found.push(...(await checks.focus(viewport)));
  found.push(...(await checks.motion(viewport)));
  found.push(...(await checks.textSpacing(viewport)));
}
found.push(...(await checks.reflow()));
found.push(...(await checks.largerText()));
await site.close();

const sizes = Viewport.main.map((viewport) => viewport.label).join(' and ');
const larger = AccessChecks.textSizes.map(({ percent, viewport }) => `${percent} % at ${viewport.width} px`).join(' and ');
const done = `Text contrast, target sizes, focus stops, wide text spacing and text contrast while the page scrolls with motion at ${sizes}, reflow at ${AccessChecks.limits.reflowWidth} px, font size ${larger}: no finding.`;
console.log(found.length ? found.join('\n') : done);
if (found.length) process.exitCode = 1;
