import { LegalPages } from '../page/LegalPages.ts';
import { Copy } from './Copy.ts';
import { SiteBuilder, SitePaths } from './SiteBuilder.ts';

/** Where the command says what it built, and why it stopped. */
export type CommandOutput = Pick<Console, 'log' | 'error'>;

/** The command `npm run build`. `scripts/build.ts` says what it takes and what it reports. */
export class BuildCommand {
  private static readonly publish = '--publish';
  private readonly out: string;
  private readonly content: string;
  private readonly output: CommandOutput;

  /** `out` is the folder that gets the site. `content` is the folder of the copy. */
  constructor(out: string = SitePaths.dist, content: string = SitePaths.content, output: CommandOutput = console) {
    this.out = out;
    this.content = content;
    this.output = output;
  }

  /** Builds the site for the arguments of the command line. Returns the exit code. */
  async run(args: string[]): Promise<number> {
    try {
      this.check(args);
      await new SiteBuilder(this.out, { content: this.content }).build();
      this.output.log(`Built ${this.out}/`);
      return 0;
    } catch (error) {
      this.output.error((error as Error).message);
      return 1;
    }
  }

  /** The stops of the command. They come before the build writes a file. */
  private check(args: string[]): void {
    const unknown = args.filter((argument) => argument !== BuildCommand.publish);
    if (unknown.length) throw new Error(`The build takes ${BuildCommand.publish} and no other argument. It got: ${unknown.join(' ')}`);
    if (!args.includes(BuildCommand.publish)) return;
    const copy = new Copy(this.content);
    LegalPages.requireText(copy);
    copy.requirePublicDemo();
  }
}
