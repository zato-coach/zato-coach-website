import { PageMeasure } from '../src/build/PageMeasure.ts';
import { ServedSite, Viewport } from '../src/build/ServedSite.ts';

// Prints one table per window size: for each section its scroll length in window heights,
// the states of its graphic, the words in view with the page at its top, and the words in the markup.
// Then it checks that the page is not longer than its limit, and that each term of the headline
// fits the headline, at each window width between the two below.
// It exits with an error when the page is too long or a term does not fit.
/** The page stays at 2 window heights per section or less on average in the wide window: 24 for its 12 sections. */
const longestPage = { viewport: Viewport.wide, windowHeights: 24 };
const headlineWidths = { from: 320, to: 1440, height: 900 };
const site = await ServedSite.open();
const measure = new PageMeasure(site.url, await site.launch());
const lengths = new Map<Viewport, number>();
for (const viewport of Viewport.main) {
  const sections = await measure.sections(viewport);
  lengths.set(viewport, PageMeasure.lengthOf(sections));
  console.log(`\n${viewport.label}\n`);
  console.log(PageMeasure.table(sections));
}
const fits = await measure.headline(headlineWidths.from, headlineWidths.to, headlineWidths.height);
await site.close();

const length = lengths.get(longestPage.viewport)!;
console.log(`\nPage at ${longestPage.viewport.label}: ${length.toFixed(2)} window heights. The limit is ${longestPage.windowHeights}.`);
if (length > longestPage.windowHeights) {
  console.log('The page is too long.');
  process.exitCode = 1;
}

const tightest = fits.reduce((least, fit) => (fit.room < least.room ? fit : least));
const tooWide = fits.filter((fit) => fit.room < 0);
console.log(`\nHeadline, window widths ${headlineWidths.from} to ${headlineWidths.to} px: the least room is ${tightest.room.toFixed(1)} px, for "${tightest.term}" at ${tightest.width} px.`);
if (tooWide.length) {
  console.log(`A term does not fit at ${tooWide.length} widths, from ${tooWide[0].width} to ${tooWide[tooWide.length - 1].width} px.`);
  process.exitCode = 1;
}
