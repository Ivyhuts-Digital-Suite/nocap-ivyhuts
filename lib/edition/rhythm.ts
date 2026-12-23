/** SOP 10.3 suggested weekly rhythm. A planning hint, not a quota. */
const RHYTHM: Record<number, string> = {
  1: "Monday: housing news",
  2: "Tuesday: student guidance",
  3: "Wednesday: rental / real-estate insight",
  4: "Thursday: international student update",
  5: "Friday: industry analysis or IVYHUTS update",
};
export function weeklyTheme(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`).getUTCDay();
  return RHYTHM[d] ?? "Weekend: post only when it serves a clear editorial purpose";
}
