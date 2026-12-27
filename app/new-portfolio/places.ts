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
};
export const TITLES: Record<Item, string> = { work: "My work", about: "About me", play: "Experiments", hello: "Say hello" };

export const LINKS = {
  resume: "https://drive.google.com/file/d/1MAS_fTZHq872cINWJ88LZCdNPj7FlIzs/view?usp=sharing",
  linkedin: "https://www.linkedin.com/in/vdpop/",
  x: "https://x.com/VaradPuran71532",
  github: "https://github.com/varadpuranik123",
};
