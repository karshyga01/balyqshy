// Every deploy, the 3-hourly scheduled ones included, runs `npm test` first (.github/workflows/deploy.yml). So no
// test may fail on what the owner normally does in the admin, or the first such save would stop every deploy.
// This copies the owner data (src/data, src/content) to a temporary folder, applies typical owner edits and
// runs every test that reads owner data against the copy (BALYQSHY_DATA_ROOT, see data-root.ts):
// - a new published article pair is added: ru, and kk in a folder that may not exist yet (the first KZ
//   article). It is synthetic, with its own slug and translation key, so this test never depends on the
//   status of the real articles or on which translations exist;
// - next year's ban record is added as a draft: a 21st+ file, with a free-form file name;
// - second case: additionally every real article (ru and kk) is published.
// The checkout's own src/ is never touched.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dump, load } from 'js-yaml';
import { describe, expect, test } from 'vitest';
import { shiftYear } from '../../src/lib/dates';
import { banRecordSchema, type BanRecordData } from '../../src/lib/schemas';

const REPO = join(import.meta.dirname, '../..');
const DATA_TESTS = ['articles', 'bans-data', 'bans-status', 'data-integrity', 'fish-data', 'places-data', 'tackle-data', 'keystatic-roundtrip'].map(
  (name) => `tests/unit/${name}.test.ts`,
);
const NEW_BAN = 'zz-test-2027.yaml';
// Names no real article uses (zz- prefix): one new translation pair.
const NEW_KEY = 'zz-owner-edits-test';
const NEW_RU = `${NEW_KEY}.mdoc`;
const NEW_KK = `${NEW_KEY}-kk.mdoc`;

/** A valid, published guide as the admin writes it. */
function article(title: string, description: string): string {
  return [
    '---',
    `title: '${title}'`,
    `description: '${description}'`,
    'section: gaidy',
    'level: novichok',
    'status: published',
    "updatedAt: '2026-12-07'",
    `translationKey: ${NEW_KEY}`,
    '---',
    '',
    'Текст статьи.',
    '',
  ].join('\n');
}

function addArticles(root: string) {
  const ru = join(root, 'src/content/articles/ru');
  const kk = join(root, 'src/content/articles/kk');
  mkdirSync(ru, { recursive: true });
  mkdirSync(kk, { recursive: true });
  for (const f of [join(ru, NEW_RU), join(kk, NEW_KK)]) expect(existsSync(f), `${f} must be new`).toBe(false);
  writeFileSync(join(ru, NEW_RU), article('Тестовая статья', 'Описание тестовой статьи.'));
  writeFileSync(join(kk, NEW_KK), article('Сынақ мақала', 'Сынақ мақаланың сипаттамасы.'));
}

function addNextYearBan(root: string) {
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

/** Publish every real article, whatever its status now. */
function publishAll(root: string): number {
  let n = 0;
  for (const lang of ['ru', 'kk']) {
    const dir = join(root, 'src/content/articles', lang);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.mdoc'))) {
      const text = readFileSync(join(dir, f), 'utf8');
      writeFileSync(join(dir, f), text.replace(/^status: draft$/m, 'status: published'));
      n++;
    }
  }
  return n;
}

/** Copy the owner data, apply `edit`, run the owner-data tests against the copy; returns their output. */
function runOnEditedCopy(edit: (root: string) => void): string {
  const root = mkdtempSync(join(tmpdir(), 'balyqshy-owner-edits-'));
  try {
    cpSync(join(REPO, 'src/data'), join(root, 'src/data'), { recursive: true });
    cpSync(join(REPO, 'src/content'), join(root, 'src/content'), { recursive: true });
    edit(root);
    const run = spawnSync(process.execPath, [join(REPO, 'node_modules/vitest/vitest.mjs'), 'run', '--reporter=verbose', ...DATA_TESTS], {
      cwd: REPO,
      // A clean child run: none of this run's VITEST_* variables, only the data root.
      env: { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('VITEST'))), BALYQSHY_DATA_ROOT: root },
      encoding: 'utf8',
    });
    const out = `${run.stdout}\n${run.stderr}`;
    expect(run.status, out).toBe(0);
    return out;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe('tests that read owner data still pass after typical owner edits', () => {
  test('new published ru + kk articles and a 21st draft ban file', { timeout: 180_000 }, () => {
    const out = runOnEditedCopy((root) => {
      addArticles(root);
      addNextYearBan(root);
    });
    // The nested run really read the edited copy.
    expect(out).toContain(NEW_BAN);
    expect(out).toContain(NEW_KK);
  });

  test('the same with every real article published', { timeout: 180_000 }, () => {
    const out = runOnEditedCopy((root) => {
      expect(publishAll(root)).toBeGreaterThan(0);
      addArticles(root);
      addNextYearBan(root);
    });
    expect(out).toContain(NEW_BAN);
  });
});
