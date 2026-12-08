import { getTimes, getMoonIllumination } from 'suncalc';
import type { ISODate } from '../types';

export function sunMoon(
  date: ISODate,
  lat: number,
  lon: number,
): { sunrise: Date; sunset: Date; moonPhase: number } {
  const noon = new Date(`${date}T12:00:00+05:00`);
  const times = getTimes(noon, lat, lon);
  if (!times.sunrise || !times.sunset) throw new Error(`No sunrise/sunset on ${date} at ${lat},${lon}`);
  return {
    sunrise: times.sunrise,
    sunset: times.sunset,
    moonPhase: getMoonIllumination(noon).phase,
  };
}

/** Illuminated fraction of the Moon (0–1) at an instant. */
export function moonIllumination(at: Date): number {
  return getMoonIllumination(at).fraction;
}

/** Principal Moon phases: 0 new moon, 1 first quarter, 2 full moon, 3 last quarter. */
export type Quarter = 0 | 1 | 2 | 3;

export interface MoonEvent {
  quarter: Quarter;
  /** Instant of the phase (UTC). */
  at: Date;
}

const RAD = Math.PI / 180;
const sin = (deg: number) => Math.sin(deg * RAD);
const cos = (deg: number) => Math.cos(deg * RAD);
/** TT − UT in the 2020s, about 69 s (IERS); far below the precision a calendar day needs. */
const DELTA_T_DAYS = 69 / 86400;
const JD_UNIX_EPOCH = 2440587.5;

/**
 * Instant of a principal phase by J. Meeus, «Astronomical Algorithms», 2nd ed., ch. 49 (error well under a
 * minute in this century). suncalc's phase angle is a low-precision formula (off by up to a few hours), which is
 * enough for a bite score but can put a new or full moon on the wrong calendar day near midnight. k: lunation
 * number counted from the new moon of 2000-01-06, integer for new moons (+0.25, +0.5, +0.75 for the others).
 */
function phaseInstant(k: number, quarter: Quarter): Date {
  const T = k / 1236.85;
  let jde =
    2451550.09766 + 29.530588861 * k + 0.00015437 * T ** 2 - 0.00000015 * T ** 3 + 0.00000000073 * T ** 4;
  const E = 1 - 0.002516 * T - 0.0000074 * T ** 2;
  const M = 2.5534 + 29.1053567 * k - 0.0000014 * T ** 2 - 0.00000011 * T ** 3;
  const Mp = 201.5643 + 385.81693528 * k + 0.0107582 * T ** 2 + 0.00001238 * T ** 3 - 0.000000058 * T ** 4;
  const F = 160.7108 + 390.67050284 * k - 0.0016118 * T ** 2 - 0.00000227 * T ** 3 + 0.000000011 * T ** 4;
  const Om = 124.7746 - 1.56375588 * k + 0.0020672 * T ** 2 + 0.00000215 * T ** 3;

  if (quarter === 0 || quarter === 2) {
    const full = quarter === 2;
    jde +=
      (full ? -0.40614 : -0.4072) * sin(Mp) +
      (full ? 0.17302 : 0.17241) * E * sin(M) +
      (full ? 0.01614 : 0.01608) * sin(2 * Mp) +
      (full ? 0.01043 : 0.01039) * sin(2 * F) +
      (full ? 0.00734 : 0.00739) * E * sin(Mp - M) -
      (full ? 0.00515 : 0.00514) * E * sin(Mp + M) +
      (full ? 0.00209 : 0.00208) * E * E * sin(2 * M) -
      0.00111 * sin(Mp - 2 * F) -
      0.00057 * sin(Mp + 2 * F) +
      0.00056 * E * sin(2 * Mp + M) -
      0.00042 * sin(3 * Mp) +
      0.00042 * E * sin(M + 2 * F) +
      0.00038 * E * sin(M - 2 * F) -
      0.00024 * E * sin(2 * Mp - M) -
      0.00017 * sin(Om) -
      0.00007 * sin(Mp + 2 * M) +
      0.00004 * sin(2 * Mp - 2 * F) +
      0.00004 * sin(3 * M) +
      0.00003 * sin(Mp + M - 2 * F) +
      0.00003 * sin(2 * Mp + 2 * F) -
      0.00003 * sin(Mp + M + 2 * F) +
      0.00003 * sin(Mp - M + 2 * F) -
      0.00002 * sin(Mp - M - 2 * F) -
      0.00002 * sin(3 * Mp + M) +
      0.00002 * sin(4 * Mp);
  } else {
    jde +=
      -0.62801 * sin(Mp) +
      0.17172 * E * sin(M) -
      0.01183 * E * sin(Mp + M) +
      0.00862 * sin(2 * Mp) +
      0.00804 * sin(2 * F) +
      0.00454 * E * sin(Mp - M) +
      0.00204 * E * E * sin(2 * M) -
      0.0018 * sin(Mp - 2 * F) -
      0.0007 * sin(Mp + 2 * F) -
      0.0004 * sin(3 * Mp) -
      0.00034 * E * sin(2 * Mp - M) +
      0.00032 * E * sin(M + 2 * F) +
      0.00032 * E * sin(M - 2 * F) -
      0.00028 * E * E * sin(Mp + 2 * M) +
      0.00027 * E * sin(2 * Mp + M) -
      0.00017 * sin(Om) -
      0.00005 * sin(Mp - M - 2 * F) +
      0.00004 * sin(2 * Mp + 2 * F) -
      0.00004 * sin(Mp + M + 2 * F) +
      0.00004 * sin(Mp - 2 * M) +
      0.00003 * sin(Mp + M - 2 * F) +
      0.00003 * sin(3 * M) +
      0.00002 * sin(2 * Mp - 2 * F) +
      0.00002 * sin(Mp - M + 2 * F) -
      0.00002 * sin(3 * Mp + M);
    const W =
      0.00306 -
      0.00038 * E * cos(M) +
      0.00026 * cos(Mp) -
      0.00002 * cos(Mp - M) +
      0.00002 * cos(Mp + M) +
      0.00002 * cos(2 * F);
    jde += quarter === 1 ? W : -W;
  }

  // Planetary arguments, the same for every phase.
  const A = [
    [299.77 + 0.107408 * k - 0.009173 * T ** 2, 0.000325],
    [251.88 + 0.016321 * k, 0.000165],
    [251.83 + 26.651886 * k, 0.000164],
    [349.42 + 36.412478 * k, 0.000126],
    [84.66 + 18.206239 * k, 0.00011],
    [141.74 + 53.303771 * k, 0.000062],
    [207.14 + 2.453732 * k, 0.00006],
    [154.84 + 7.30686 * k, 0.000056],
    [34.52 + 27.261239 * k, 0.000047],
    [207.19 + 0.121824 * k, 0.000042],
    [291.34 + 1.844379 * k, 0.00004],
    [161.72 + 24.198154 * k, 0.000037],
    [239.56 + 25.513099 * k, 0.000035],
    [331.55 + 3.592518 * k, 0.000023],
  ];
  for (const [arg, coef] of A) jde += coef * sin(arg);

  return new Date((jde - DELTA_T_DAYS - JD_UNIX_EPOCH) * 86400_000);
}

/** Principal Moon phases with `from <= at < to`, in time order. */
export function moonEvents(from: Date, to: Date): MoonEvent[] {
  const yearOf = (d: Date) => d.getUTCFullYear() + d.getUTCMonth() / 12;
  // Start one lunation early and stop one late: k from the year is only approximate.
  const k0 = Math.floor((yearOf(from) - 2000) * 12.3685) - 1;
  const k1 = Math.ceil((yearOf(to) - 2000) * 12.3685) + 1;
  const out: MoonEvent[] = [];
  for (let k = k0; k <= k1; k++) {
    for (const quarter of [0, 1, 2, 3] as const) {
      const at = phaseInstant(k + quarter / 4, quarter);
      if (at >= from && at < to) out.push({ quarter, at });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}
