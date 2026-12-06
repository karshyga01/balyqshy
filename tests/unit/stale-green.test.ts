// Stale-green guard and the island's refresh rule: only a LATER day in Kazakhstan counts (M-1), and a green
// build-time status turns neutral once its build day is over (I-4). Browser behaviour: tests/e2e/stale-green.spec.ts.
import { describe, expect, test } from 'vitest';
import { guardGreen } from '../../src/components/bans/staleGreen';
import { isLaterDay } from '../../src/lib/bans/stale';
import { formatDayMonth, staleGreenAttrs } from '../../src/lib/bans/view';

describe('isLaterDay', () => {
  test('later day → true; same or earlier day (device clock behind) → false', () => {
    expect(isLaterDay('2026-03-03', '2026-03-02')).toBe(true);
    expect(isLaterDay('2027-01-01', '2026-12-31')).toBe(true);
    expect(isLaterDay('2026-03-02', '2026-03-02')).toBe(false);
    expect(isLaterDay('2026-03-01', '2026-03-02')).toBe(false);
    expect(isLaterDay('2025-12-31', '2026-01-01')).toBe(false);
  });
});

describe('staleGreenAttrs', () => {
  test('build day and the neutral text, ru and kk, card and index chip', () => {
    expect(formatDayMonth('2026-03-02')).toBe('02.03');
    expect(staleGreenAttrs('ru', '2026-03-02')).toEqual({
      'data-ban-day': '2026-03-02',
      'data-stale': 'Статус на 02.03 — откройте страницу области',
    });
    expect(staleGreenAttrs('kk', '2026-03-02')['data-stale']).toBe('02.03 күнгі мәртебе — облыс бетін ашыңыз');
    expect(staleGreenAttrs('ru', '2026-03-02', true)['data-stale']).toBe('Статус на 02.03');
    expect(staleGreenAttrs('kk', '2026-03-02', true)['data-stale']).toBe('02.03 күнгі мәртебе');
  });
});

/** Just enough of an element for guardGreen: dataset, a label child and a hidden-in-place child. */
function fakeStatus(tone: string, day = '2026-03-02') {
  const label = { textContent: 'Сезонного запрета сейчас нет' };
  const sub = { style: { visibility: '' } };
  const el = {
    dataset: { tone, banDay: day, stale: 'Статус на 02.03 — откройте страницу области' } as Record<string, string>,
    textContent: '',
    querySelector: (sel: string) => (sel === '[data-stale-label]' ? label : null),
    querySelectorAll: (sel: string) => (sel === '[data-stale-hide]' ? [sub] : []),
  };
  return { el: el as unknown as HTMLElement, label, sub, dataset: el.dataset };
}

describe('guardGreen', () => {
  test('green, build day over → neutral, neutral text in the label, sub hidden in place', () => {
    const s = fakeStatus('green');
    guardGreen(s.el, '2026-03-03');
    expect(s.dataset.tone).toBe('neutral');
    expect(s.label.textContent).toBe('Статус на 02.03 — откройте страницу области');
    expect(s.sub.style.visibility).toBe('hidden');
  });

  test('green on the build day or with the device clock behind → unchanged', () => {
    for (const today of ['2026-03-02', '2026-02-01']) {
      const s = fakeStatus('green');
      guardGreen(s.el, today);
      expect(s.dataset.tone, today).toBe('green');
      expect(s.label.textContent, today).toBe('Сезонного запрета сейчас нет');
      expect(s.sub.style.visibility, today).toBe('');
    }
  });

  test('red, amber and neutral are never touched; a previous hiding is undone (home picker)', () => {
    for (const tone of ['red', 'amber', 'neutral']) {
      const s = fakeStatus(tone);
      s.sub.style.visibility = 'hidden';
      guardGreen(s.el, '2026-12-31');
      expect(s.dataset.tone).toBe(tone);
      expect(s.label.textContent).toBe('Сезонного запрета сейчас нет');
      expect(s.sub.style.visibility).toBe('');
    }
  });

  test('without a label child the element itself gets the text (index chip)', () => {
    const chip = { dataset: { tone: 'green', banDay: '2026-03-02', stale: 'Статус на 02.03' }, textContent: 'Без запрета', querySelector: () => null, querySelectorAll: () => [] };
    guardGreen(chip as unknown as HTMLElement, '2026-03-03');
    expect(chip.textContent).toBe('Статус на 02.03');
    expect(chip.dataset.tone).toBe('neutral');
  });
});
