/** Only rain when it really rains where the visitor is; dry if that can't be known. */
export async function isRaining(): Promise<boolean> {
  const asked = new URLSearchParams(location.search).get("weather");
  if (asked) return asked === "rain";
  try {
    const { rain } = (await (await fetch("/api/weather")).json()) as { rain: boolean | null };
    return rain === true;
  } catch {
    return false;
  }
}
