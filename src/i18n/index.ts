import type { Lang } from '../lib/types';
import { kk } from './kk';
import { ru, type Dict, type DictKey } from './ru';

export type { Dict, DictKey };
export const dictionaries: Record<Lang, Dict> = { ru, kk };

/**
 * UI string for `key` in `lang`. Optional `params` fill `{name}` placeholders
 * (see the list in ru.ts); placeholders without a value are left as they are.
 */
export function t(lang: Lang, key: DictKey, params?: Record<string, string | number>): string {
  const template = dictionaries[lang][key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : match,
  );
}
