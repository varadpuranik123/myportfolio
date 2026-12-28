import type { IconName } from "./Icon";

/** Everything the page says, kept in one place. */
export type Item = "work" | "about" | "play" | "hello";
export const ITEMS: Item[] = ["work", "about", "play", "hello"];
export type Place = "valley" | "table" | Item;

export const HINTS: Record<string, string> = {
  table: "Sit down, the coffee’s hot",
  work: "See my work",
  about: "Know about me",
  play: "Try my experiments",
  hello: "Say hello",
  coffee: "Take a sip",
  kettle: "Pour a refill",
  croissant: "Dip the croissant",
  rocket: "Launch it",
};
export const ICON: Record<string, IconName> = { table: "cup", work: "laptop", about: "person", play: "game", hello: "mail", coffee: "cup", kettle: "kettle", croissant: "bread", rocket: "rocket" };
/** What the food and drink say depends on how much is left. */
export function hint(name: string, sips: number, bites: number) {
  if (name === "coffee") return ["All gone. Try the kettle", "Finish it", "Take another sip", "Take a sip"][sips];
  if (name === "kettle" && sips === 3) return "Your cup is still full";
  if (name === "croissant") return bites === 4 ? "Only crumbs left" : bites === 3 ? "The last bite" : sips === 0 ? "Take a bite" : bites ? "Dip it again" : "Dip the croissant";
  return HINTS[name];
}
export const TITLES: Record<Item, string> = { work: "My work", about: "About me", play: "Experiments", hello: "Say hello" };

export const LINKS = {
  resume: "https://drive.google.com/file/d/1MAS_fTZHq872cINWJ88LZCdNPj7FlIzs/view?usp=sharing",
  linkedin: "https://www.linkedin.com/in/vdpop/",
  x: "https://x.com/VaradPuran71532",
  github: "https://github.com/varadpuranik123",
};
