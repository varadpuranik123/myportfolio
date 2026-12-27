import { headers } from "next/headers";

/**
 * Is it raining where the visitor is? Vercel adds a rough, city-level position to each
 * request. It is rounded further, used for this one lookup, and never stored.
 */
const WET = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]);
const cache = { headers: { "Cache-Control": "private, max-age=900" } };

export async function GET() {
  const h = await headers(), lat = Number(h.get("x-vercel-ip-latitude") ?? NaN), lon = Number(h.get("x-vercel-ip-longitude") ?? NaN);
  if (!(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return Response.json({ rain: null }, cache);
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(1)}&longitude=${lon.toFixed(1)}&current=weather_code`, { next: { revalidate: 900 }, signal: AbortSignal.timeout(2500) });
    const code = r.ok ? (await r.json())?.current?.weather_code : null;
    return Response.json({ rain: typeof code === "number" ? WET.has(code) : null }, cache);
  } catch {
    return Response.json({ rain: null }, cache);
  }
}
