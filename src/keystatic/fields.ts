// Field builders for the Keystatic admin (keystatic.config.ts).
//
// The admin rewrites a whole file from these definitions on every save, so each builder writes the
// value exactly the way src/lib/schemas.ts expects it on disk:
// - dates stay quoted 'YYYY-MM-DD' strings (Keystatic's own date field writes a YAML timestamp,
//   which the YAML loader turns into a Date and the Zod schemas reject);
// - optional keys are left out when empty (never written as '', {} or false);
// - fields that store an object or a list declare it in `storedShape`, which the parity test
//   (tests/unit/keystatic-parity.test.ts) compares with the Zod schema.
//
// No JSX here: the project has no React JSX setup outside the admin, so inputs use createElement.
import { fields, type BasicFormField, type FormFieldInputProps, type FormFieldStoredValue } from '@keystatic/core';
import { Grid, VStack, HStack } from '@keystar/ui/layout';
import { NumberField } from '@keystar/ui/number-field';
import { TextLink } from '@keystar/ui/link';
import { TextArea, TextField } from '@keystar/ui/text-field';
import { Text } from '@keystar/ui/typography';
import { createElement as h, useState } from 'react';
import { SLUG_RE } from '../lib/schemas';

type Shape = 'leaf' | { object: Record<string, Shape> } | { array: Shape };
type WithShape<F> = F & { storedShape: Shape };

const L10N_SHAPE: Shape = { object: { ru: 'leaf', kk: 'leaf' } };
const LIST_SHAPE: Shape = { array: 'leaf' };

/** Shared hint for fields the owner should not need to touch. */
export const TECH = 'Техническое поле — не менять без необходимости.';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const slugPattern = {
  regex: SLUG_RE,
  message: 'Только латинские строчные буквы, цифры и дефисы, например karagandinskaya-oblast',
};

function withShape<F extends object>(field: F, storedShape: Shape): WithShape<F> {
  return Object.assign(field, { storedShape });
}

/** Required text in both languages: `{ ru, kk }`. */
export function l10n(opts: { label: string; description?: string; multiline?: boolean; minLength?: number }) {
  const lang = (label: string) =>
    fields.text({
      label,
      multiline: opts.multiline,
      validation: { isRequired: true, length: { min: opts.minLength ?? 1 } },
    });
  return fields.object(
    { ru: lang('Русский'), kk: lang('Қазақша') },
    { label: opts.label, description: opts.description },
  );
}

type L10nValue = { ru: string; kk: string };

function L10nPairInput(
  props: FormFieldInputProps<L10nValue> & { label: string; description?: string; multiline: boolean },
) {
  const [touched, setTouched] = useState(false);
  const half = (props.value.ru.trim() === '') !== (props.value.kk.trim() === '');
  const error = (props.forceValidation || touched) && half ? 'Заполните оба языка или оставьте оба поля пустыми' : undefined;
  const lang = (key: 'ru' | 'kk', label: string) => {
    const common = {
      label,
      value: props.value[key],
      onChange: (v: string) => props.onChange({ ...props.value, [key]: v }),
      onBlur: () => setTouched(true),
      errorMessage: key === 'kk' ? error : undefined,
    };
    return props.multiline ? h(TextArea, common) : h(TextField, common);
  };
  return h(
    VStack,
    { gap: 'regular' },
    h(Text, { weight: 'semibold' }, props.label),
    props.description ? h(Text, { size: 'small', color: 'neutralSecondary' }, props.description) : null,
    lang('ru', 'Русский'),
    lang('kk', 'Қазақша'),
  );
}

/** Optional text in both languages: `{ ru, kk }` or no key at all when both are empty. */
export function optionalL10n(opts: {
  label: string;
  description?: string;
  multiline?: boolean;
}): WithShape<BasicFormField<L10nValue, L10nValue, L10nValue | null>> {
  const parse = (value: FormFieldStoredValue): L10nValue => {
    if (value === undefined) return { ru: '', kk: '' };
    if (typeof value !== 'object' || value === null || Array.isArray(value) || value instanceof Date) {
      throw new Error(`${opts.label}: ожидается { ru, kk }`);
    }
    const extra = Object.keys(value).filter((k) => k !== 'ru' && k !== 'kk');
    if (extra.length) throw new Error(`${opts.label}: лишние ключи ${extra.join(', ')}`);
    const { ru = '', kk = '' } = value as Record<string, unknown>;
    if (typeof ru !== 'string' || typeof kk !== 'string') throw new Error(`${opts.label}: ru и kk должны быть текстом`);
    return { ru, kk };
  };
  const validate = (value: L10nValue): L10nValue => {
    if ((value.ru.trim() === '') !== (value.kk.trim() === '')) {
      throw new Error(`${opts.label}: заполните оба языка или оставьте оба поля пустыми`);
    }
    return value;
  };
  const isEmpty = (value: L10nValue) => value.ru.trim() === '' && value.kk.trim() === '';
  return withShape(
    {
      kind: 'form',
      label: opts.label,
      Input: (props: FormFieldInputProps<L10nValue>) =>
        h(L10nPairInput, { ...props, label: opts.label, description: opts.description, multiline: opts.multiline ?? false }),
      defaultValue: () => ({ ru: '', kk: '' }),
      parse,
      validate,
      serialize: (value) => ({ value: isEmpty(value) ? undefined : { ru: value.ru, kk: value.kk } }),
      reader: {
        parse: (value) => {
          const v = validate(parse(value));
          return isEmpty(v) ? null : v;
        },
      },
    },
    L10N_SHAPE,
  );
}

/**
 * Calendar date stored as a quoted 'YYYY-MM-DD' string. Keystatic's date picker, but serialized as a
 * string instead of a YAML timestamp.
 */
export function isoDate(opts: {
  label: string;
  description?: string;
  /** New entries start with today's date. */
  defaultToday?: boolean;
}): BasicFormField<string | null, string, string> {
  const base = fields.date({
    label: opts.label,
    description: opts.description,
    validation: { isRequired: true },
    defaultValue: opts.defaultToday ? { kind: 'today' } : undefined,
  });
  const validate = (value: string | null): string => {
    const v = base.validate(value);
    if (!ISO_DATE_RE.test(v)) throw new Error(`${opts.label}: дата в формате ГГГГ-ММ-ДД`);
    return v;
  };
  return {
    ...base,
    validate,
    serialize: (value) => ({ value: value ?? undefined }),
    reader: { parse: (value) => validate(base.parse(value)) },
  };
}

function UrlWithOpenLink(props: FormFieldInputProps<string | null> & { BaseInput: BasicFormField<string | null>['Input'] }) {
  const { BaseInput, ...inputProps } = props;
  const href = props.value && /^https:\/\//.test(props.value) ? props.value : undefined;
  return h(
    VStack,
    { gap: 'small' },
    h(BaseInput, inputProps),
    href
      ? h(
          HStack,
          { gap: 'small' },
          h(TextLink, { href, target: '_blank', rel: 'noopener noreferrer', prominence: 'high' }, 'Открыть ↗'),
          h(Text, { size: 'small', color: 'neutralSecondary' }, 'источник откроется в новой вкладке'),
        )
      : null,
  );
}

/** Required https:// link with an «Открыть» link under the input that opens it in a new tab. */
export function httpsUrl(opts: { label: string; description?: string }): BasicFormField<string | null, string, string> {
  const base = fields.url({ label: opts.label, description: opts.description, validation: { isRequired: true } });
  const validate = (value: string | null): string => {
    const v = base.validate(value);
    if (!v.startsWith('https://')) throw new Error(`${opts.label}: ссылка должна начинаться с https://`);
    return v;
  };
  return {
    ...base,
    Input: (props) => h(UrlWithOpenLink, { ...props, BaseInput: base.Input }),
    validate,
    reader: { parse: (value) => validate(base.parse(value)) },
  };
}

/** Select whose '' option means "not set": the key is left out of the file. */
export function optionalSelect<const V extends string>(opts: {
  label: string;
  description?: string;
  emptyLabel: string;
  options: readonly { label: string; value: V }[];
}) {
  const base = fields.select({
    label: opts.label,
    description: opts.description,
    defaultValue: '',
    options: [{ label: opts.emptyLabel, value: '' }, ...opts.options] as readonly { label: string; value: V | '' }[],
  });
  return { ...base, serialize: (value: V | '') => ({ value: value === '' ? undefined : value }) };
}

/** Checkbox that writes `true` or nothing (the Zod field is `boolean | undefined`). */
export function optionalFlag(opts: { label: string; description?: string }) {
  const base = fields.checkbox({ label: opts.label, description: opts.description });
  return { ...base, serialize: (value: boolean) => ({ value: value ? true : undefined }) };
}

/** Required multiselect stored as a YAML list of ids. */
export function idList<const V extends string>(opts: {
  label: string;
  description?: string;
  options: readonly { label: string; value: V }[];
}) {
  const base = fields.multiselect({ label: opts.label, description: opts.description, options: opts.options });
  const validate = (value: readonly V[]) => {
    if (value.length === 0) throw new Error(`${opts.label}: выберите хотя бы один вариант`);
    return base.validate(value);
  };
  return withShape({ ...base, validate, reader: { parse: (value: FormFieldStoredValue) => validate(base.parse(value)) } }, LIST_SHAPE);
}

/** Optional list of entries of another collection; the key is left out when nothing is picked. */
export function optionalRelationList(opts: { label: string; description?: string; collection: string }) {
  const base = fields.multiRelationship({ label: opts.label, description: opts.description, collection: opts.collection });
  return withShape(
    { ...base, serialize: (value: string[]) => ({ value: value.length ? value : undefined }) },
    LIST_SHAPE,
  );
}

/** Field whose value is the file name (Keystatic `slugField`); it is not written into the file. */
export function fileName(opts: { label: string; description: string }) {
  return fields.text({ label: opts.label, description: opts.description, validation: { isRequired: true, pattern: slugPattern } });
}

/** Multiselect stored as a YAML list of ids; may be empty (written as []). */
export function multiList<const V extends string>(opts: {
  label: string;
  description?: string;
  options: readonly { label: string; value: V }[];
}) {
  return withShape(fields.multiselect({ label: opts.label, description: opts.description, options: opts.options }), LIST_SHAPE);
}

/** Optional single text: the key is left out of the file when empty. */
export function optionalText(opts: { label: string; description?: string; multiline?: boolean }) {
  const base = fields.text({ label: opts.label, description: opts.description, multiline: opts.multiline });
  return { ...base, serialize: (value: string) => ({ value: value.trim() === '' ? undefined : value }) };
}

const MONTH_NAMES = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

function MonthActivityInput(props: FormFieldInputProps<number[]> & { label: string; description?: string }) {
  return h(
    VStack,
    { gap: 'regular' },
    h(Text, { weight: 'semibold' }, props.label),
    props.description ? h(Text, { size: 'small', color: 'neutralSecondary' }, props.description) : null,
    h(
      Grid,
      { columns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 'regular' },
      ...MONTH_NAMES.map((month, i) =>
        h(NumberField, {
          key: month,
          label: month,
          value: props.value[i],
          minValue: 0,
          maxValue: 3,
          step: 1,
          onChange: (v: number) => {
            const next = [...props.value];
            next[i] = Number.isFinite(v) ? Math.round(v) : 0;
            props.onChange(next);
          },
        }),
      ),
    ),
  );
}

/**
 * Bite activity by month: 12 integers 0–3 (January first), stored as a YAML list. The admin shows one labelled
 * field per month instead of an unlabelled list.
 */
export function monthActivity(opts: { label: string; description?: string }): WithShape<BasicFormField<number[], number[], number[]>> {
  const validate = (value: number[]): number[] => {
    if (value.length !== 12 || value.some((v) => !Number.isInteger(v) || v < 0 || v > 3)) {
      throw new Error(`${opts.label}: для каждого из 12 месяцев — целое число от 0 до 3`);
    }
    return value;
  };
  const parse = (value: FormFieldStoredValue): number[] => {
    if (value === undefined) return Array(12).fill(0);
    if (!Array.isArray(value)) throw new Error(`${opts.label}: ожидается список из 12 чисел`);
    return value.map((v) => (typeof v === 'number' ? v : Number.NaN));
  };
  return withShape(
    {
      kind: 'form',
      label: opts.label,
      Input: (props: FormFieldInputProps<number[]>) => h(MonthActivityInput, { ...props, label: opts.label, description: opts.description }),
      defaultValue: () => Array(12).fill(0),
      parse,
      validate,
      serialize: (value) => ({ value }),
      reader: { parse: (value) => validate(parse(value)) },
    },
    LIST_SHAPE,
  );
}

type TextGroupValue<K extends string> = Record<K, string>;

function TextGroupInput<K extends string>(
  props: FormFieldInputProps<TextGroupValue<K>> & {
    label: string;
    description?: string;
    keys: readonly { key: K; label: string; description?: string }[];
  },
) {
  return h(
    VStack,
    { gap: 'regular' },
    h(Text, { weight: 'semibold' }, props.label),
    props.description ? h(Text, { size: 'small', color: 'neutralSecondary' }, props.description) : null,
    ...props.keys.map(({ key, label, description }) =>
      h(TextField, {
        key,
        label,
        description,
        value: props.value[key],
        onChange: (v: string) => props.onChange({ ...props.value, [key]: v }),
      }),
    ),
  );
}

/**
 * Optional group of short texts stored as one object with only the filled keys, e.g. contacts
 * `{ phone, instagram }`; no key at all when every text is empty. Formats are checked by the Zod schema.
 */
export function optionalTextGroup<const K extends string>(opts: {
  label: string;
  description?: string;
  keys: readonly { key: K; label: string; description?: string }[];
}): WithShape<BasicFormField<TextGroupValue<K>, TextGroupValue<K>, Partial<TextGroupValue<K>> | null>> {
  const names = opts.keys.map((k) => k.key);
  const empty = () => Object.fromEntries(names.map((k) => [k, ''])) as TextGroupValue<K>;
  const parse = (value: FormFieldStoredValue): TextGroupValue<K> => {
    if (value === undefined) return empty();
    if (typeof value !== 'object' || value === null || Array.isArray(value) || value instanceof Date) {
      throw new Error(`${opts.label}: ожидается набор полей`);
    }
    const extra = Object.keys(value).filter((k) => !(names as string[]).includes(k));
    if (extra.length) throw new Error(`${opts.label}: лишние ключи ${extra.join(', ')}`);
    const out = empty();
    for (const k of names) {
      const v = (value as Record<string, unknown>)[k];
      if (v === undefined) continue;
      if (typeof v !== 'string') throw new Error(`${opts.label}: поле ${k} должно быть текстом`);
      out[k] = v;
    }
    return out;
  };
  const filled = (value: TextGroupValue<K>): Partial<TextGroupValue<K>> | null => {
    const entries = names.filter((k) => value[k].trim() !== '').map((k) => [k, value[k].trim()]);
    return entries.length ? (Object.fromEntries(entries) as Partial<TextGroupValue<K>>) : null;
  };
  return withShape(
    {
      kind: 'form',
      label: opts.label,
      Input: (props: FormFieldInputProps<TextGroupValue<K>>) =>
        h(TextGroupInput<K>, { ...props, label: opts.label, description: opts.description, keys: opts.keys }),
      defaultValue: empty,
      parse,
      validate: (value) => value,
      serialize: (value) => ({ value: (filled(value) ?? undefined) as FormFieldStoredValue }),
      reader: { parse: (value) => filled(parse(value)) },
    },
    { object: Object.fromEntries(names.map((k) => [k, 'leaf' as Shape])) },
  );
}
