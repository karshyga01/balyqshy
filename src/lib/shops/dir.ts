// Folder of the shops files: the real data, or the e2e fixtures in a test build (BALYQSHY_TEST=1). Shared by
// src/content.config.ts and the page loader, so a build without any shops file neither warns about an empty
// collection nor reads it (the site builds with no shops at all).
import { existsSync, readdirSync } from 'node:fs';

export const SHOPS_DIR = process.env.BALYQSHY_TEST === '1' ? './tests/fixtures/data/shops' : './src/data/shops';

/** True when the folder has at least one shops file. */
export function hasShopFiles(dir: string = SHOPS_DIR): boolean {
  return existsSync(dir) && readdirSync(dir).some((f) => f.endsWith('.yaml'));
}
