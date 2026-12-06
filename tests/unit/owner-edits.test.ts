// Every deploy, the 3-hourly scheduled ones included, runs `npm test` first (.github/workflows/deploy.yml). So no
// test may fail on what the owner normally does in the admin, or the first such save would stop every deploy.
// This copies the owner data (src/data, src/content) to a temporary folder, applies typical owner edits
// and runs every test that reads owner data against the copy (BALYQSHY_DATA_ROOT, see data-root.ts):
// - a real article is published;
// - the first KZ article is added (src/content/articles/kk did not exist before);
// - next year's ban record is added as a draft: a 21st+ file, with a free-form file name.
// The checkout's own src/ is never touched.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dump, load } from 'js-yaml';
import { expect, test } from 'vitest';
import { shiftYear } from '../../src/lib/dates';
import { banRecordSchema, type BanRecordData } from '../../src/lib/schemas';

const REPO = join(import.meta.dirname, '../..');
const DATA_TESTS = ['articles', 'bans-data', 'bans-status', 'data-integrity', 'keystatic-roundtrip'].map(
  (name) => `tests/unit/${name}.test.ts`,
);
const NEW_BAN = 'zz-test-2027.yaml';
const KK_ARTICLE = 'balyq-aulau-erezheleri.mdoc';

function ownerEdits(root: string) {
  const ru = join(root, 'src/content/articles/ru');
  const draft = readdirSync(ru)
    .filter((f) => f.endsWith('.mdoc'))
    .find((f) => /^status: draft$/m.test(readFileSync(join(ru, f), 'utf8')));
  expect(draft, 'a real draft article to publish').toBeDefined();
  const published = readFileSync(join(ru, draft!), 'utf8').replace(/^status: draft$/m, 'status: published');
  writeFileSync(join(ru, draft!), published);

  // The first KZ article: a published translation (same translationKey) in a new folder.
  mkdirSync(join(root, 'src/content/articles/kk'), { recursive: true });
  writeFileSync(join(root, 'src/content/articles/kk', KK_ARTICLE), published);

  // Next year's record, copied from this year's and not yet verified (Keystatic's «Duplicate»).
  const bans = join(root, 'src/data/bans');
  const base = readdirSync(bans).filter((f) => f.endsWith('.yaml')).sort()[0];
  const rec = banRecordSchema.parse(load(readFileSync(join(bans, base), 'utf8'))) as BanRecordData;
  const next: BanRecordData = {
    ...rec,
    year: rec.year + 1,
    verification: 'draft',
    periods: rec.periods.map((p) => ({ ...p, from: shiftYear(p.from, 1), to: shiftYear(p.to, 1) })),
  };
  writeFileSync(join(bans, NEW_BAN), dump(next));
}

test('tests that read owner data still pass after typical owner edits', { timeout: 180_000 }, () => {
  const root = mkdtempSync(join(tmpdir(), 'balyqshy-owner-edits-'));
  try {
    cpSync(join(REPO, 'src/data'), join(root, 'src/data'), { recursive: true });
    cpSync(join(REPO, 'src/content'), join(root, 'src/content'), { recursive: true });
    ownerEdits(root);

    const run = spawnSync(process.execPath, [join(REPO, 'node_modules/vitest/vitest.mjs'), 'run', '--reporter=verbose', ...DATA_TESTS], {
      cwd: REPO,
      // A clean child run: none of this run's VITEST_* variables, only the data root.
      env: { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('VITEST'))), BALYQSHY_DATA_ROOT: root },
      encoding: 'utf8',
    });
    const out = `${run.stdout}\n${run.stderr}`;
    expect(run.status, out).toBe(0);
    // The nested run really read the edited copy.
    expect(out).toContain(NEW_BAN);
    expect(out).toContain(KK_ARTICLE);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
