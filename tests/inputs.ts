/** What the site is built from, as the tests read it: the copy files and the snapshot of the demo workspace. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { DemoSnapshot } from '../src/build/DemoSnapshot.ts';
import { SitePaths } from '../src/build/SiteBuilder.ts';

export const copyOf = (name: string) => parse(readFileSync(join(SitePaths.content, `${name}.yaml`), 'utf8'));
export const demo = DemoSnapshot.load(SitePaths.demo);

/** Every string in the copy files, at any depth. */
export function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings);
  return [];
}
