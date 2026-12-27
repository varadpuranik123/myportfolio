export type Project = {
  slug: string;
  name: string;
  kind: string;
  line: string;
  facts: [label: string, value: string][];
  /** Where to visit it. */
  link?: string;
  screens: { src: string; name: string }[];
};

const ASTRO_SCREENS = ["Sign in", "Dashboard and menu", "Appointments", "Instant consultation", "Joining a call", "On the call", "Chat and birth chart", "Messages and profile", "Working hours", "Holidays"];

export const PROJECTS: Project[] = [
  {
    slug: "astro",
    name: "Partner app for astrologers",
    kind: "App",
    line: "Bookings, live calls, chat and availability in one app.",
    facts: [["My part", "UI and UX design"], ["Made with", "Figma"], ["Where", "Inddev, 2024 to 2025"]],
    screens: ASTRO_SCREENS.map((name, i) => ({ src: `/work/astro-${i + 1}.webp`, name })),
  },
  // Motion Library joins this list once it is finished and Varad's to show.
  {
    slug: "harshal",
    name: "Harshal’s portfolio",
    kind: "Website",
    line: "A personal site that lets the work talk.",
    facts: [["My part", "Design and build"], ["Made with", "Figma and Framer"], ["For", "Harshal Pathak"]],
    link: "https://harshal15.framer.website/",
    screens: ["Projects", "Experience", "Certificates and education", "About him"].map((name, i) => ({ src: `/work/harshal-${i + 2}.webp`, name })),
  },
];
