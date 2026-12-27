import type { Metadata, Viewport } from "next";
import World from "./World";

export const metadata: Metadata = {
  title: "Varad Puranik, designer and developer",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#0a0f2a", viewportFit: "cover" };

export default function NewPortfolio() {
  return <World />;
}
