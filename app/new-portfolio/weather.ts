/** Rain where the visitor is; if that can't be known, the valley has weather of its own. */
export async function isRaining(): Promise<boolean> {
  const asked = new URLSearchParams(location.search).get("weather");
  if (asked) return asked === "rain";
  try {
    const { rain } = (await (await fetch("/api/weather")).json()) as { rain: boolean | null };
    if (typeof rain === "boolean") return rain;
  } catch { /* offline: fall through */ }
  // roughly one three-hour stretch in three is wet
  const stretch = Math.floor(Date.now() / 10_800_000);
  return ((Math.imul(stretch, 2654435761) >>> 0) / 4294967296) < 0.34;
}
