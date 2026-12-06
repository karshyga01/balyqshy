import { describe, expect, test } from 'vitest';
import { seasonFor } from '../../src/lib/season';

// The home page picks its «Сезон сейчас» block at build time from the build day.
describe('seasonFor', () => {
  test('by month: dec–feb winter, mar–may spring, jun–aug summer, sep–nov autumn', () => {
    expect(seasonFor('2026-12-06')).toBe('winter');
    expect(seasonFor('2027-03-01')).toBe('spring');
    expect(seasonFor('2027-06-01')).toBe('summer');
    expect(seasonFor('2027-09-01')).toBe('autumn');
    expect(seasonFor('2027-02-28')).toBe('winter');
  });

  test('month boundaries', () => {
    expect(seasonFor('2027-01-01')).toBe('winter');
    expect(seasonFor('2027-05-31')).toBe('spring');
    expect(seasonFor('2027-08-31')).toBe('summer');
    expect(seasonFor('2027-11-30')).toBe('autumn');
    expect(seasonFor('2027-12-01')).toBe('winter');
  });
});
