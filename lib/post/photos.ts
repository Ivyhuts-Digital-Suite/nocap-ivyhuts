import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Pillar } from "@/lib/types";

/** CC0 / public-domain photos; sources are listed in assets/post-photos/credits.json. */
const PHOTOS_PER_PILLAR = 2;

export function photoFile(pillar: Pillar, seed: string): string {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `${pillar}-${(h % PHOTOS_PER_PILLAR) + 1}.jpg`;
}

/** The picture for a story as a data URL, or undefined so the card falls back to drawn artwork. */
export async function stockPhoto(pillar: Pillar, seed: string): Promise<string | undefined> {
  try {
    const bytes = await readFile(path.join(process.cwd(), "assets", "post-photos", photoFile(pillar, seed)));
    return `data:image/jpeg;base64,${bytes.toString("base64")}`;
  } catch {
    return undefined;
  }
}
