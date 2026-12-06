// Ban statuses are computed for a day (the build day, or the day an island last refreshed them). Client code
// compares that day with the device's date in Kazakhstan. Only a LATER device date counts: a phone whose
// clock is behind must never replace a correct status with one for an older day (ISO dates compare as strings).
import type { ISODate } from '../types';

/** True when `today` is a later calendar day than `day`. */
export function isLaterDay(today: ISODate, day: ISODate): boolean {
  return today > day;
}
