import type { Metadata, Viewport } from "next";
import World from "./World";

export const metadata: Metadata = {
  title: "Varad Puranik, designer and developer",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#0b1a10", viewportFit: "cover" };

export default function NewPortfolio() {
  return <World />;
}
