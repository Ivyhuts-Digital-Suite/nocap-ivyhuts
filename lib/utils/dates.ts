export const DEFAULT_TZ = "Asia/Singapore";

export function editionDate(now = new Date(), tz = DEFAULT_TZ): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return p; // YYYY-MM-DD
}
const asDate = (iso: string) => new Date(`${iso}T12:00:00Z`);
export function longDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", year: "numeric", month: "long", day: "numeric" }).format(asDate(iso));
}
export function usLongDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", year: "numeric", month: "long", day: "numeric" }).format(asDate(iso));
}
export function weekday(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long" }).format(asDate(iso));
}
export function shortDate(iso: string, tz = "UTC"): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
}
export function roman(n: number): string {
  const map: [number, string][] = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let out = ""; for (const [v, s] of map) while (n >= v) { out += s; n -= v; } return out || "I";
}
/** Volume = years since founding year (placeholder 2026 = I); number = day of year. */
export function volumeNumber(iso: string): { volume: number; number: number } {
  const d = asDate(iso); const y = d.getUTCFullYear();
  const start = Date.UTC(y, 0, 0); const day = Math.floor((d.getTime() - start) / 86400000);
  return { volume: Math.max(1, y - 2025), number: day };
}
export const pad2 = (n: number) => String(n).padStart(2, "0");
