# Zato Coach Website

The public website of the Zato coach: one static page. The Impressum page and the privacy page are built when they have their text.

## Run

Node 26 or later. No framework. The build runs the TypeScript sources directly.

```
npm ci
npm run dev        # write the site to dist/, serve http://127.0.0.1:4173/, rebuild on change
npm run build      # write the site to dist/
npm run build -- --publish   # the build of the deploy: it stops while a legal page has no text or the demo workspace is not public
npm run check      # type check and tests
npm run shots      # screenshots of the page in .shots/
npm run measure    # scroll length, graphic states and words of each section; whether the page is short enough and each headline term fits
npm run access     # accessibility checks: contrast, target sizes, focus stops, reflow, larger text, text spacing
npm run snapshot -- <path>   # take data/demo.json from a checkout of the demo workspace
npm run images     # draw the social preview and the PNG icons into static/
```

`npm run dev` builds again after a change in `content/`, `src/`, `data/` or `static/`. The copy, the snapshot, the styles, the script of the page and the static files are read again.
The code that the build runs (`src/build/`, `src/page/`, `src/lib/`) is not: start the command again after a change there.
When a build stops, the command prints why. `dist/` is not complete until the next build.

`shots`, `measure`, `access` and `images` need a browser of Playwright: `npx playwright install chromium`.
Each of them builds the site into a temp folder and serves it on a free port.
The script of a command in `scripts/` says what the command takes and what it reports.
A pull request and each push to `main` run `npm run check` and `npm run build` (`.github/workflows/check.yml`).
The workflows name each action by its commit, with the version as a comment. For a new version, take the commit of its tag: `gh api repos/actions/checkout/commits/<tag> --jq .sha`.

## Where the copy is

All text of the site is in `content/`, one YAML file per section.
The name of a file is the id of its section: `top`, `agent`, `loop`, `conversation`, `coach`, `method`, `memory`, `data`, `tools`, `open-source`, `start`, `questions`.
The class of the section in `src/page/` and its stylesheet in `src/styles/` have the same name.
The copy describes plugin 0.2.1: the steps of the start block, the requirements, the privacy rows and the platform names restate its README and its user guide.

| Other file | Text |
|---|---|
| `site.yaml` | Page title, description, address of the site, named links, if the demo workspace is public (`demo_public`), labels of the header |
| `lap.yaml` | The four steps of the loop |
| `llms.yaml` | The text of `llms.txt`: title, summary, and the links of each section. A link is a name from the links of `site.yaml`. `legal` has a note for each legal page, by the link of the page in `legal.yaml`: a page that has text gets a link in the Legal section, and the build stops when its note is missing. |
| `footer.yaml` | The footer of every page: its note, its links, the license line, the copyright line and the people that it names |
| `legal.yaml` | The Impressum page and the privacy page. `body` is the text of a page: a list of paragraphs and headings. A paragraph keeps its line breaks and can have links. `lang` is the language of a page that is not in English. A page without a paragraph is not built and has no link in the footer, and the build for a publish stops. |

Copy text can hold `` `code` `` and `**strong words**`.
`{name}` in a text is a value that the build puts there. The comment above the text says what each name is.
The build stops when a text that the page needs is not in the copy, or when a copy file is no valid YAML. The message names the copy file.
It also stops when the description of a figure (`alt`) is empty.
A link is `[text](target)` in a text or the key `link: target`: the target is a name under `links:` in `site.yaml`, or `#id` for a place on the page (`#q-<id>` for a question).

The social preview (`static/social-preview.png`) is a picture. It shows the headline with its first term (`top.yaml`), `social_line` (`site.yaml`) and the mark with the four steps (`lap.yaml`). Run `npm run images` after a change of one of them, of the styles or the fonts of the site, or of the logo.

## The demo data

The page shows files, numbers and prompts of the demo workspace (zato-coach-demo-workspace).
The build does not read that repository. It reads `data/demo.json`, a snapshot that is committed here.
The snapshot says which commit it is from (`source`).

To refresh it:

```
npm run snapshot -- ../zato-coach-demo-workspace
npm run check
```

The workspace folders of the checkout must have no uncommitted changes.
The command reads the files that git tracks there. It does not read a symbolic link.
It stops when a file is not as a rule of `src/build/DemoWorkspace.ts` reads it, and it writes `data/demo.json` only when it did not stop. The message names what is missing, and for a frontmatter, a record or the dashboard data also the file.
The command needs `git` and `uv`: it runs the swim splitter of the demo workspace on its sample swim. The swim splitter gets `PATH`, `HOME` and the `UV_*` variables of the environment, and no other.
Where the copy has a `{name}`, the build takes the value from the snapshot.
Some texts of the copy type a value of the demo workspace: the shares and the words of the scopes, the kind and the folder of the pin in the loop, the sentences of the second chat, the platform of the demo workspace in the list of the platforms, the sentence of the platforms figure, the finding of the tool, the weeks of coaching in the start block. A test compares each of them with the snapshot. When one no longer fits, `npm run check` fails and the test names the text. `npm run build` does not stop for it.

The study of the page is the one that `DemoWorkspace.study` names. The snapshot takes the last run under its `runs/` folder and finds the two tables of the run by their columns (`src/build/StudyRun.ts`). It stops when two tables have the same columns, when a table has a cell in quotes, or when a cell that it reads is empty.
`content/tools.yaml` names the one clear difference of the study. The build stops when the study of the snapshot has another one, or none.

The section `method` shows each Markdown file of the snapshot as a page, lit by the layer in which the coach loads it.
`src/page/ContextLayers.ts` holds the rules of the plugin for the layers: which files are part of every session, and which documents the digest of the session start lists.

The section `memory` shows each Markdown file of the snapshot as a row of a folder tree (`src/page/WorkspaceTree.ts`).
`WorkspaceTree.openAtFirst` names the folders that are open at first. `Memory.opened` names the file that is open at first.
The page as built shows this state. Without the script the folders do not fold, a file still opens by its row, and a link to a file is plain text.
The script (`src/client/FolderTree.ts`) folds the folders, turns the links on and draws the links of the open file again.
A link in a file is a wikilink: `[[file]]`, `[[file#heading]]` or `[[file|text]]`. The snapshot and the page read it with one rule (`src/build/Wikilink.ts`).
A link to a file has the address `#open-<id of the file>`. With this address the page opens the file and brings its row into view. After a reload, and on the way back from another page, the script opens the file and leaves the place of the page to the browser.
In a narrow window the page of a file is below the tree. A tap or a click on the row of a file brings its page into view. The arrow keys choose a file and bring its row into view, not its page.
A link in the page of a file opens the other file in its place. When the start of that file is above the header then, the page brings it into view.

Two kinds of rows do not open. Below a record is one row for each original that it keeps: the snapshot lists them as `originals` of the record.
The last row is the inbox. The snapshot counts its items as `inbox`, and the build stops when it is not empty: the row says that it is empty.
`Memory.filed` names the record that the row of the inbox opens.

## Where things are

| Path | Content |
|---|---|
| `content/` | The copy |
| `data/demo.json` | The snapshot of the demo workspace |
| `src/page/` | One class per section. Each class turns its copy into HTML. `Page.ts` sets the order of the sections. |
| `src/lib/` | Code that the build and the browser share. `LapTrack` reads the track from the mark path. `Comet` draws the mark at any point of its lap. `TreeArcs` draws the links between the rows of the workspace tree. `StageTravel` holds the travel distance and the rest of a stage that stays in view. |
| `src/client/` | The script of the page |
| `src/styles/` | The styles, one file per section. `tokens.css` holds colors, fonts and spacing. `forced.css` holds what the page changes when a contrast theme of the system forces its colours. |
| `src/brand/` | The logo files, copied from `assets/logo/` of zato-coach-plugin. Change them there, then copy. The header replaces the label and the two colours of `zato-lockup-light.svg`. The build stops when the file does not have one of them. |
| `src/fonts/` | Newsreader and IBM Plex Mono: one folder per family with its font files |
| `src/build/` | The build: HTML escaping, copy loader, snapshot, asset bundler, dev server, screenshots, measurement, accessibility checks. `LlmsText` writes `dist/llms.txt`. |
| `static/` | Files that go to the site as they are. `static/` is the root of the site. `npm run images` writes the pictures. `static/assets/` holds the license texts of the fonts. |
| `scripts/` | Entry points for the commands above |
| `tests/` | Tests, one file per subject. They run with `node --test`. `inputs.ts` gives the copy and the snapshot to the test files. `built.ts` gives the built site, a folder of the copy with changed copy files, and a site that is built with one copy file changed: the tests of the legal pages give a page a text with it. |

## Files of other projects

| Files | From | License |
|---|---|---|
| `src/fonts/newsreader/`, `static/assets/newsreader-OFL.txt` | `files/newsreader-latin-opsz-normal.woff2` and `LICENSE` of the npm package `@fontsource-variable/newsreader` 5.3.0 | SIL Open Font License 1.1 |
| `src/fonts/ibm-plex-mono/`, `static/assets/ibm-plex-mono-LICENSE.txt` | `fonts/split/woff2/IBMPlexMono-Regular-Latin1.woff2`, `IBMPlexMono-Medium-Latin1.woff2` and `LICENSE.txt` of `@ibm/plex-mono` 2.5.0, the npm package of IBM | SIL Open Font License 1.1 with the reserved font name "Plex" |
| The GitHub mark in `src/page/Header.ts` | The icon `mark-github-16` of Octicons 19.15.0 (github.com/primer/octicons, the npm package `@primer/octicons`) | MIT License, copyright GitHub Inc. |
| The LinkedIn mark in `src/page/Footer.ts` | The icon `linkedin` of Bootstrap Icons 1.13.2 (github.com/twbs/icons, the npm package `bootstrap-icons`) | MIT License, copyright The Bootstrap Authors |

The font files are as in their packages. The site has the license text of each family next to the fonts in `assets/`.
The path of each mark is as in its package. The LinkedIn mark is a trademark of LinkedIn. The footer shows it in one colour, as the link to the LinkedIn page of a person.
The Latin1 file of IBM Plex Mono has the characters U+0020 to U+007E, U+00A0 to U+00FF and some punctuation. A character outside of it, an arrow for example, shows in the mono font of the system: it needs one more file of the package (`IBMPlexMono-*-Pi.woff2`).

## How the page moves

The page as built shows every graphic in its end state, with all text. This is what a visitor without the script sees, and a visitor who asked for reduced motion.
It is also the page when the script does not load, or stops with an error before it has started the page (the inline script in `src/page/Document.ts`).
For a print the stages go to that state as well (`src/client/Calm.ts`), and the header stays at the top of the page.

With the script, the scroll position takes each graphic through its states (`src/client/StateStage.ts`).
A state is an element with a name and a range: `Parts.state({ name, from, to })` in the class of the section.
The script gives the element its progress as `--p`. The styles draw from that.

- A stage with a travel distance (`--travel` in the styles of the section) stays in view while the page scrolls that distance, when it fits the window. The ranges are shares of that distance.
  At the end of the distance the stage rests: it stays in view, with its graphic complete, while the page scrolls `--rest` window heights more (`src/styles/tokens.css`). The stage of the agent rests before its last state, in which its setup leaves (`data-rests` of the stage).
  `src/lib/StageTravel.ts` turns a scroll distance into a share and a share into a scroll distance, for the script and for `npm run shots`.
- A stage without a travel distance, or one that does not fit, scrolls by. Its states draw while its figure (`data-figure`) moves up the window. Without a figure, each state draws when it comes up into the window.

After a reload, and on the way back from another page, the page is at the place where it was.
The browser sets the scroll position before the script runs. Until the stages have decided, the styles give each stage with a travel distance the height of a pinned stage (`--pinned`, under `.js:not(.decided)` in `src/styles/parts.css`): the page is high enough for the position.
`src/client/RestoredPlace.ts` reads the position when the script starts, and sets it again when the parts of the page have started.
A stage keeps the height of its section while it measures whether it fits the window (`ScrollStage.fitsPinned`): the page below it stays in its place.

Text that a state brings in has its full colour after one third of the state (`--text-rise` in `src/styles/tokens.css`).
Text that shows before its state starts is grey, with a contrast of 4.5 to 1 or more.

The loop has its own script (`src/client/LoopStage.ts`). `src/page/Loop.ts` says where each step starts. The table at the top of the script says where each part of the figure draws.
The first screen, the agent section and the loop show the same drawing of the mark (`src/page/LapFigure.ts`), with the robot head of the agent in it (`src/page/AgentHead.ts`).
`src/client/LapCarry.ts` carries the figure of one section over into the stage of the next one: the mark stays in the window on its way from the first place to the second.
Where a stage does not fit the window, each figure stays in its section as built.
The class says how it works. Its parts are `src/client/WayPosition.ts`, `src/client/FigurePlace.ts` and the styles in `src/styles/lap.css`.

Three parts move by themselves: the last term of the headline, the mark of the first screen at rest, and the wheel of the scopes below the loop.
`src/client/AutoMotion.ts` says whether they may run. Each pause button of the page (`Parts.motionToggle()`) pauses all three.
The styles draw the wheel and turn it (`src/styles/loop.css`). A hand turns it too (`src/client/ScopeWheel.ts`): a drag of the mouse or of a finger, a wheel step or a trackpad swipe to the side, and the two buttons at the ends of the track.
The wheel then goes to a scope, rests there as long as after a turn of its own, and turns on by itself.
A swipe up or down and a wheel step up or down over the wheel scroll the page.
While the motion is paused, the scopes are the row as built: a narrow window shows all of them, and there is nothing to turn.

## Larger text

A visitor can set a larger font size or a wider text spacing in the browser. Text then takes more lines, and the page must not scroll sideways.
`npm run access` checks this for a font size of 150 % in a window of 320 px and of 200 % in a window of 390 px, and for the text spacing of WCAG 1.4.12.
A figure follows the window, not the font size. `--figure-rem` (`src/styles/tokens.css`) is the unit for a label that must fit a figure: the rem, and not more than a twentieth of the window width.

## What the page loads

A page loads files of the site and nothing else: no font, script, picture or request goes to another host.
The main page loads its three font files before the styles ask for them (`Document.earlyFonts`): a font that arrives late changes the height of the text, and a browser that is on its way to a target of the page then stops at another place. A legal page loads the font of its text early.
A test checks the pages, the styles and the script: the address of a host is in a link to follow, in the address of the page itself (the canonical link and the social preview), in the name of the SVG namespace and in the text that a page shows. At any other place it fails the test.
Each page has a content security policy (`Document.policy` in `src/page/Document.ts`), so the browser holds the page to it.
The main page has two inline scripts. The policy names each by its hash, and the build computes the hashes.
The legal pages run no script and have no style attribute: their policy allows neither.

## Deploy

The work is done in the private development repository. The public repository (`zato-coach/zato-coach-website`) gets the release commits.
`.github/workflows/deploy.yml` builds the site in the public repository and publishes it on GitHub Pages. Both jobs run only there: a run in the private repository skips them.
The workflow runs on every push to `main`, and on request (Actions, Deploy, Run workflow).
It installs, runs `npm run check`, builds with `npm run build -- --publish`, and deploys `dist/`. It uses the `GITHUB_TOKEN` of the run and no other secret.
A run on request for another branch builds and does not deploy.
The deployment leaves out each file and folder of `dist/` whose name starts with a dot.

The Deploy run needs three things, and it fails while one of them is missing:

- The demo workspace is public. `links.demo` in `content/site.yaml` is the address of its public repository. Set `demo_public` to `true` when that repository has its first release. The build for a publish stops while `demo_public` is `false`: the page links to the demo workspace.
- Each legal page has its text (`body` in `content/legal.yaml`). The build for a publish stops without it and names the page: the site is not published without its legal pages.
- The Pages source of the public repository is GitHub Actions (step 1 below).

Set this once in the public repository on GitHub:

1. Settings, Pages, Build and deployment, Source: switch from "Deploy from a branch" (the placeholder) to **GitHub Actions** before the push of the first release commit. Then check that the custom domain is still `zato.coach`.
2. Settings, Pages, Custom domain: `zato.coach`. When the DNS check passes, turn on **Enforce HTTPS**.

Set this once at the DNS provider of `zato.coach`: the records that the GitHub docs name for an apex domain in "Managing a custom domain for your GitHub Pages site" (`A` and `AAAA` records for the apex, and a `CNAME` record for `www` that points to `zato-coach.github.io`).
`zato-coach.com` forwards to `https://zato.coach`. The repository `zato-coach/zato-coach-com-redirect` does that; this repository does nothing for it.

The address of the site is `url` in `content/site.yaml`: `https://zato.coach/`.
Only the canonical link, the social preview and the links of `llms.txt` use the address.
Every other URL of the page is relative, so the site works at any address and in any folder. A test checks this.
