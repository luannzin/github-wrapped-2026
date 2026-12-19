import { linkCard } from "@/share/link-card";

// The front door's own image, drawn once when the site is built. A handle's
// comes from /api/card/{handle}.
export const alt = "2026, written in little green squares";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return linkCard(null, "en");
}
