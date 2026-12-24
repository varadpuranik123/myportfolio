import type { Metadata, Viewport } from "next";
import Worlds from "./Worlds";

export const metadata: Metadata = {
  title: "New portfolio sceneries | Varad Puranik",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#0b1238", viewportFit: "cover" };

export default function NewPortfolio() {
  return <Worlds />;
}
