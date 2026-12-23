import type { Pillar } from "@/lib/types";
import { hashString, mulberry32 } from "@/lib/utils/seeded";

/** Original engraving-style artwork for post images (no third-party photos, no mascot). */
export function postArt(pillar: Pillar, seed: string): string {
  const r = mulberry32(hashString(seed)); const ink = "#2a221b";
  const n = (v: number) => v.toFixed(1);
  const defs = `<defs><pattern id="d" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="4" cy="4" r="1.8" fill="${ink}"/></pattern><pattern id="h" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="${ink}" stroke-width="1.3"/></pattern></defs>`;
  const houses = () => {
    let x = 20, out = "";
    while (x < 900) {
      const w = 100 + r() * 70, h = 150 + r() * 160, y = 430 - h, roof = 45 + r() * 40;
      out += `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${r() > 0.5 ? "url(#h)" : "#f6f0e4"}" stroke="${ink}" stroke-width="3"/><path d="M${n(x - 10)} ${n(y)} L${n(x + w / 2)} ${n(y - roof)} L${n(x + w + 10)} ${n(y)} Z" fill="url(#d)" stroke="${ink}" stroke-width="3"/>`;
      for (let wy = y + 24; wy < 370; wy += 56) for (let wx = x + 18; wx < x + w - 34; wx += 44) out += `<rect x="${n(wx)}" y="${n(wy)}" width="24" height="32" fill="${r() > 0.75 ? "#C8960C" : "#f6f0e4"}" stroke="${ink}" stroke-width="2"/>`;
      x += w + 22;
    }
    return out + `<rect x="0" y="430" width="960" height="10" fill="${ink}"/>`;
  };
  const globe = () => `<circle cx="480" cy="250" r="205" fill="url(#d)" stroke="${ink}" stroke-width="4"/>${[60, 120, 170].map((rx) => `<ellipse cx="480" cy="250" rx="${rx}" ry="205" fill="none" stroke="${ink}" stroke-width="2"/>`).join("")}${[-130, -65, 0, 65, 130].map((dy) => `<ellipse cx="480" cy="${250 + dy}" rx="${n(Math.sqrt(205 * 205 - dy * dy))}" ry="14" fill="none" stroke="${ink}" stroke-width="2"/>`).join("")}<path d="M110 380 Q480 60 850 380" fill="none" stroke="#5E3A6B" stroke-width="6" stroke-dasharray="14 12"/>`;
  const body = pillar === "international" ? globe() : houses();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 480" preserveAspectRatio="xMidYMid slice">${defs}<circle cx="${n(770 + r() * 80)}" cy="90" r="46" fill="url(#d)" stroke="${ink}" stroke-width="2"/>${body}</svg>`;
}
