import { watch } from 'node:fs';
import { DevServer } from '../src/build/DevServer.ts';
import { SiteBuilder, SitePaths } from '../src/build/SiteBuilder.ts';

const port = 4173;
const watched = ['content', 'src', 'data', 'static'];
const builder = new SiteBuilder(SitePaths.dist, { minify: false });

try {
  await builder.build();
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
console.log(`Serving ${await new DevServer(SitePaths.dist).listen(port)}. Reload the page after a change.`);

let pending: NodeJS.Timeout | undefined;
for (const folder of watched) {
  watch(folder, { recursive: true }, () => {
    clearTimeout(pending);
    pending = setTimeout(() => builder.build().then(() => console.log('Rebuilt'), (error) => console.error(error.message)), 120);
  });
}
