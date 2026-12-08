// Every tackle set (src/data/tackle/<setId>.yaml) against the schema and the guides. Research agents and the owner
// can run it alone:
//
//   npx vitest run tests/unit/tackle-data.test.ts
//
// A failure names the file, the item, the model and the field, in Russian. Field rules (2–3 models of different
// budget, word counts, no prices, links or «лучший» in published texts, https store links) live in
// tackleSetSchema; guide references in tackleRefErrors. Sets are owner-editable in the admin («Снасти»), so
// nothing here depends on how many sets there are.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { tackleRefErrors } from '../../src/lib/tackle/view';
import { entryIdFromPath, tackleSetSchema } from '../../src/lib/schemas';
import type { TackleSet } from '../../src/lib/types';
import { dataPath } from './data-root';

const dir = dataPath('src/data/tackle');
const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.yaml')) : [];

const articlesDir = dataPath('src/content/articles/ru');
/** RU guides (section gaidy), drafts included. */
const guideSlugs = new Set(
  readdirSync(articlesDir)
    .filter((f) => f.endsWith('.mdoc'))
    .filter((f) => /^section:\s*gaidy\s*$/m.test(/^---\r?\n([^]*?)\r?\n---/.exec(readFileSync(`${articlesDir}/${f}`, 'utf8'))?.[1] ?? ''))
    .map((f) => f.replace(/\.mdoc$/, '')),
);

/** «items.0.options.1.specs: в тексте есть цена — …» */
function issues(raw: unknown): string[] {
  const r = tackleSetSchema.safeParse(raw);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.') || '(файл)'}: ${i.message}`);
}

describe('tackle data (src/data/tackle)', () => {
  test('the beginner guides exist (sets refer to them)', () => {
    expect(guideSlugs.has('spinning-dlya-novichka')).toBe(true);
  });

  test('file names are set ids (/^[a-z0-9-]+$/)', () => {
    for (const f of files) expect(entryIdFromPath(f), f).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });

  test.each(files)('%s', (name) => {
    const raw = parse(readFileSync(`${dir}/${name}`, 'utf8')) as unknown;
    const schemaIssues = issues(raw);
    expect(schemaIssues, `${name}\n${schemaIssues.join('\n')}`).toEqual([]);
    const errors = tackleRefErrors(entryIdFromPath(name), raw as TackleSet, { guideSlugs });
    expect(errors, errors.join('\n')).toEqual([]);
  });
});
