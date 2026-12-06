import type { Lang } from '../lib/types';
import { kk } from './kk';
import { ru, type Dict, type DictKey } from './ru';

export type { Dict, DictKey };
export const dictionaries: Record<Lang, Dict> = { ru, kk };

/** Fill `{name}` placeholders in `template`; placeholders without a value are left as they are. */
export function fill(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : match,
  );
}

/**
 * UI string for `key` in `lang`. Optional `params` fill `{name}` placeholders
 * (see the list in ru.ts); placeholders without a value are left as they are.
 */
export function t(lang: Lang, key: DictKey, params?: Record<string, string | number>): string {
  return fill(dictionaries[lang][key], params);
}
