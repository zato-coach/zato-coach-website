# AGENTS.md

Guidance for agents that develop this repository.

## What this is

The public website of the Zato coach: one static main page. The Impressum page and the privacy page are built when they have their text.
A build in TypeScript writes the site into `dist/`. It has no framework, and Node runs the sources directly.
`README.md` says how each part works: the commands, the copy, the demo snapshot, the motion of the page, what the page loads, the deploy.

## Commands

```
npm ci
npm run check      # type check and tests
npm run build      # write the site to dist/
npm run dev        # write the site to dist/, serve http://127.0.0.1:4173/, rebuild on change
```

Run `npm run check` before each commit.
`npm run dev` does not load changed build code (`src/build/`, `src/page/`, `src/lib/`): start it again.
`shots`, `measure`, `access` and `images` need a browser of Playwright. The README lists them under "Run".

## Where things are

- `content/`: the copy, one YAML file per section. The name of a file is the id of its section.
- `data/demo.json`: the snapshot of the demo workspace. `npm run snapshot -- <path>` takes it from a checkout.
- `src/page/`: one class per section. `src/styles/`: one stylesheet per section. `src/client/`: the script of the page.
- `src/build/`: the build and the tools. `tests/`: the tests.

## Rules

- The text of the site is in `content/` only. A class of `src/page/` turns copy into HTML and types no sentence.
- A number, a day or a name of the demo workspace comes from `data/demo.json`. Where the copy types such a value, a test compares it with the snapshot.
- A page loads files of the site and nothing else. No font, script, picture or request goes to another host.
- The page shows all its text without the script.
- New behaviour of the build has a test. A guard of one line that stops the build with a message needs none.
- The README says how the repository is. Change it with the code.

## Writing rules

They hold for the copy, the README, comments and commit messages.

- Simplified Technical English: short sentences, one statement in a sentence.
- No em-dash. No marketing tone and no filler.
- Say a thing once.
- Say what is, not what changed. The reason for a change goes into the commit message.

A test checks the copy for a dash as punctuation and for phrases of marketing prose, "seamless" and "leverage" for example. It does not read the text of a legal page (`body` in `content/legal.yaml`).
