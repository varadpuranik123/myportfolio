// Which thing goes where. Build one with: node scripts/scenery/build.mjs trip-<name>
import { trip } from "./trip.mjs";
export async function load(name) {
  if (name === "dolphins") { const { leap, TRIP, spots } = await import("./north.mjs"); return trip("dolphins", TRIP, 15, leap, 0, { spots }); }
}
