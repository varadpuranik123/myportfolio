import type { Air } from "./engine";
import type { IconName } from "./Icon";

/** The sceneries. The table is the same one everywhere; the world around it changes. */
export type View = "valley" | "space";
/** The two places in every scenery: standing outside it all, and sitting at the table. */
export type Spot = "valley" | "table";
type Scenery = { name: string; icon: IconName; scenes: Record<Spot | "middle", string>; air: Record<Spot, Air>; /** Always the same light: no hours, no weather, and none of their sounds. */ timeless?: boolean };

export const VIEWS: Record<View, Scenery> = {
  valley: {
    name: "Valley", icon: "tree", scenes: { valley: "valley", table: "table", middle: "middle" },
    air: { valley: { rain: 1, petals: 1, floor: 864 }, table: { rain: 0.8, petals: 0.5, floor: 864 } },
  },
  space: {
    name: "Space", icon: "rocket", scenes: { valley: "space", table: "space-table", middle: "space-middle" },
    air: { valley: { rain: 0, petals: 0, floor: 864, meteors: 1 }, table: { rain: 0, petals: 0, floor: 864 } }, timeless: true,
  },
};
export const viewInAddress = (): View => { const v = new URLSearchParams(location.search).get("view"); return v && v in VIEWS ? (v as View) : "valley"; };
