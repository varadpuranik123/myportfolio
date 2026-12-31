import type { Air } from "./engine";
import type { IconName } from "./Icon";
import type { Tune } from "./music";

/** The sceneries. The table is the same one everywhere; the world around it changes. */
export type View = "valley" | "ocean" | "sky" | "forest" | "north" | "space" | "clash";
/** The two places in every scenery: standing outside it all, and sitting at the table. */
export type Spot = "valley" | "table";
type Scenery = {
  name: string; icon: IconName; scenes: Record<Spot | "middle", string>; air: Record<Spot, Air>;
  /** Always the same light: no hours and no weather. */
  timeless?: boolean;
  /** It has its hours, but rain never gets here. */
  dry?: boolean;
  /** The music that plays here; none where there is no air to carry it. */
  tune?: Tune;
  /** Another version of a scenery, reached from that one. */
  of?: View;
  /** Built, but not shown for now: whoever asks for it gets this one instead. */
  off?: View;
};
const scenes = (world: string) => ({ valley: world, table: `${world}-table`, middle: `${world}-middle` });

export const VIEWS: Record<View, Scenery> = {
  valley: {
    name: "Valley", icon: "tree", tune: "valley", scenes: { valley: "valley", table: "table", middle: "middle" },
    air: { valley: { rain: 1, petals: 1, floor: 864 }, table: { rain: 0.8, petals: 0.5, floor: 864 } },
  },
  ocean: {
    name: "Ocean", icon: "fish", tune: "ocean", scenes: scenes("ocean"), dry: true,
    // from the seat the water is on the other side of the glass
    air: { valley: { rain: 0, petals: 0, floor: 864, motes: ["bubbles", 1] }, table: { rain: 0, petals: 0, floor: 230, motes: ["bubbles", 0.5] } },
  },
  sky: {
    name: "Sky", icon: "cloud", tune: "sky", scenes: scenes("sky"),
    air: { valley: { rain: 1, petals: 0.4, floor: 864 }, table: { rain: 0.8, petals: 0.3, floor: 864 } },
  },
  forest: {
    name: "Forest", icon: "mushroom", tune: "forest", scenes: scenes("forest"),
    air: { valley: { rain: 0.5, petals: 0, floor: 864, motes: ["sparks", 1] }, table: { rain: 0.4, petals: 0, floor: 864, motes: ["sparks", 0.5] } },
  },
  north: {
    name: "North", icon: "snow", tune: "north", scenes: scenes("north"),
    air: { valley: { rain: 0, petals: 0, floor: 864, motes: ["snow", 1] }, table: { rain: 0, petals: 0, floor: 864, motes: ["snow", 0.6] } },
  },
  space: {
    name: "Space", icon: "rocket", off: "clash", scenes: scenes("space"), timeless: true,
    air: { valley: { rain: 0, petals: 0, floor: 864, meteors: 1 }, table: { rain: 0, petals: 0, floor: 864 } },
  },
  clash: {
    name: "Space", icon: "rocket", scenes: scenes("clash"), timeless: true, of: "space",
    air: { valley: { rain: 0, petals: 0, floor: 864, motes: ["embers", 1] }, table: { rain: 0, petals: 0, floor: 440, motes: ["embers", 0.4] } },
  },
};
export const viewInAddress = (): View => { const v = new URLSearchParams(location.search).get("view"); if (!v || !Object.hasOwn(VIEWS, v)) return "valley"; return VIEWS[v as View].off ?? (v as View); };
