/**
 * The visitor's own clock, as a point in the sky's cycle:
 * 3 night, 4 dawn, 5 day, 6 dusk, 7 night again.
 */
const SKY_BY_HOUR: [hour: number, sky: number][] = [
  [0, 3], [5, 3], // night
  [6.5, 4], // dawn
  [8.5, 5], [16.5, 5], // day
  [18.5, 6], // dusk
  [20.5, 7], [24, 7], // night
];

/** Now, or the hour asked for with ?hour= so any time of day can be looked at. */
export function now() {
  const date = new Date(), asked = new URLSearchParams(location.search).get("hour"), hour = Number(asked);
  if (asked && hour >= 0 && hour < 24) date.setHours(Math.floor(hour), (hour % 1) * 60, 0);
  return date;
}

export function skyAt(date: Date) {
  const hour = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
  const next = SKY_BY_HOUR.findIndex(([h]) => h > hour);
  const [fromHour, from] = SKY_BY_HOUR[next - 1], [toHour, to] = SKY_BY_HOUR[next];
  return from + ((to - from) * (hour - fromHour)) / (toHour - fromHour);
}
