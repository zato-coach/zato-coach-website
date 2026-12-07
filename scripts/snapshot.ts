import { DemoWorkspace } from '../src/build/DemoWorkspace.ts';
import { SitePaths } from '../src/build/SiteBuilder.ts';

const workspace = process.argv[2];
if (!workspace) {
  console.error('Usage: npm run snapshot -- <path to a checkout of zato-coach-demo-workspace>');
  process.exit(1);
}

try {
  const data = new DemoWorkspace(workspace).write(SitePaths.demo);
  console.log(`Wrote ${SitePaths.demo} from commit ${data.source.commit.slice(0, 7)} (${data.source.date}) of ${workspace}.`);
  console.log(`${data.files.length} Markdown files, ${data.study.days.length} study days, ${data.dashboard.weeks.length} weeks, ${data.tool.segments.length} swim segments.`);
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
