import { kzDateOf } from '../dates';
import type { ISODate } from '../types';
import type { HourPoint } from './met';

export interface DayWeather {
  date: ISODate;
  hours: HourPoint[];
  tempMean: number;
  pressureMean: number;
  pressureFirst: number;
  pressureLast: number;
  windMax: number;
  precipSum: number;
}

const MIN_POINTS = 4;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Group hourly points by Kazakhstan (Asia/Almaty) calendar date; days with fewer than 4 points are dropped. */
export function toDays(points: HourPoint[]): DayWeather[] {
  const sorted = [...points].sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  const byDate = new Map<ISODate, HourPoint[]>();
  for (const p of sorted) {
    const d = kzDateOf(p.time);
    const list = byDate.get(d);
    if (list) list.push(p);
    else byDate.set(d, [p]);
  }
  return [...byDate.entries()]
    .filter(([, hours]) => hours.length >= MIN_POINTS)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, hours]) => ({
      date,
      hours,
      tempMean: mean(hours.map((h) => h.tempC)),
      pressureMean: mean(hours.map((h) => h.pressureHpa)),
      pressureFirst: hours[0].pressureHpa,
      pressureLast: hours[hours.length - 1].pressureHpa,
      windMax: Math.max(...hours.map((h) => h.windMs)),
      precipSum: hours.reduce((a, h) => a + h.precipMm, 0),
    }));
}
