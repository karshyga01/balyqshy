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
