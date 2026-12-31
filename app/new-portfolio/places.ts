import type { IconName } from "./Icon";

/** Everything the page says, kept in one place. */
export type Item = "work" | "about" | "play" | "hello";
export const ITEMS: Item[] = ["work", "about", "play", "hello"];
export type Place = "valley" | "table" | Item;

export const HINTS: Record<string, string> = {
  table: "Sit down, the coffee’s hot",
  work: "Try my experiments",
  about: "Know about me",
  play: "Play a game",
  hello: "Say hello",
  coffee: "Take a sip",
  kettle: "Pour a refill",
  croissant: "Dip the croissant",
  rocket: "Launch it",
  tree: "Shake the tree",
  dolphins: "Say hi to the dolphins",
  turtle: "Swim with the turtle",
  airship: "Send it for a flight",
  boat: "Hit the booster",
};
export const ICON: Record<string, IconName> = { table: "cup", work: "laptop", about: "person", play: "game", hello: "mail", coffee: "cup", kettle: "kettle", croissant: "bread", rocket: "rocket", tree: "petal", dolphins: "fish", turtle: "fish", airship: "cloud", boat: "rocket" };
/** Things in the sceneries that set off when they are clicked, and where their hint sits: above whichever of them is pointed at. */
export const TRIPS: Record<string, [x: number, y: number][]> = { dolphins: [[436, 690], [838, 590], [588, 496]], turtle: [[400, 74]], airship: [[1216, 158]], boat: [[736, 470]] };
/** What the food and drink say depends on how much is left. */
export function hint(name: string, sips: number, bites: number) {
  if (name === "coffee") return ["All gone. Try the kettle", "Finish it", "Take another sip", "Take a sip"][sips];
  if (name === "kettle" && sips === 3) return "Your cup is still full";
  if (name === "croissant") return bites === 4 ? "Only crumbs left" : bites === 3 ? "The last bite" : sips === 0 ? "Take a bite" : bites ? "Dip it again" : "Dip the croissant";
  return HINTS[name];
}
export const TITLES: Record<Item, string> = { work: "My experiments", about: "About me", play: "Games", hello: "Say hello" };

/** Where he works now, and what he works on there: the ones that take most of his time first. */
export const COMPANIES = [{ name: "Your Brand Mate", link: "https://yourbrandmate.agency/" }, { name: "YBM Labs", link: "https://ybmlabs.com/" }];
export const WORKED_ON: { name: string; line: string; icon: IconName; shot: string; link: string }[] = [
  { name: "MatchroomOS", line: "A platform that helps business communities connect the right people. Most of my working days go here.", icon: "app", shot: "/work/site-matchroomos.webp", link: "https://matchroomos.com/" },
  { name: "Launch Day website", line: "The page that shows everything new in MatchroomOS. I defined its design, down to the smallest detail.", icon: "rocket", shot: "/work/site-launch-day.webp", link: "https://matchroomos.com/launch-day-2026/" },
  { name: "YBM Labs website", line: "The home of the AI side of Your\u00a0Brand\u00a0Mate. I defined its design here too, with every small detail in it.", icon: "site", shot: "/work/site-ybm-labs.webp", link: "https://ybmlabs.com/" },
];

export const LINKS = {
  resume: "https://drive.google.com/file/d/1MAS_fTZHq872cINWJ88LZCdNPj7FlIzs/view?usp=sharing",
  linkedin: "https://www.linkedin.com/in/vdpop/",
  x: "https://x.com/VaradPuran71532",
  github: "https://github.com/varadpuranik123",
};
