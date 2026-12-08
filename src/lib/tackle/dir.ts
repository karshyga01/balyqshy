// Folder of the tackle set files: the real data, or the e2e fixtures in a test build (BALYQSHY_TEST=1).
// Shared by src/content.config.ts and the page loader, so a build without any set neither warns about an
// empty collection nor reads it.
import { existsSync, readdirSync } from 'node:fs';

export const TACKLE_DIR = process.env.BALYQSHY_TEST === '1' ? './tests/fixtures/data/tackle' : './src/data/tackle';

/** True when the folder has at least one set file. */
export function hasTackleFiles(dir: string = TACKLE_DIR): boolean {
  return existsSync(dir) && readdirSync(dir).some((f) => f.endsWith('.yaml'));
}
