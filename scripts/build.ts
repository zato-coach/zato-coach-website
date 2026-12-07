import { BuildCommand } from '../src/build/BuildCommand.ts';

// Usage: npm run build [-- --publish]
// Writes the site to dist/. With `--publish` it is the build of the published site: it stops while a
// legal page has no text, and while the demo workspace is not public yet.
// A build that stops says why in one message, writes no file for a stop of `--publish`, and exits with an error.
process.exitCode = await new BuildCommand().run(process.argv.slice(2));
