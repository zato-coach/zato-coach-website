import { SitePaths } from '../src/build/SiteBuilder.ts';
import { SiteImages } from '../src/build/SiteImages.ts';

const files = await new SiteImages().write();
console.log(`Wrote ${files.join(', ')} to ${SitePaths.staticFiles}/`);
