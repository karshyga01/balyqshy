// Root of the owner-editable data (src/data, src/content) that the data tests read: this checkout, or a
// temporary copy with typical owner edits when owner-edits.test.ts runs them (BALYQSHY_DATA_ROOT).
import { join } from 'node:path';

export const DATA_ROOT = process.env.BALYQSHY_DATA_ROOT || join(import.meta.dirname, '../..');

/** Absolute path of `parts` under DATA_ROOT. */
export const dataPath = (...parts: string[]) => join(DATA_ROOT, ...parts);
