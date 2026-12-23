import bcrypt from "bcryptjs";

const COST = process.env.NODE_ENV === "test" ? 4 : 12;
export const hashPassword = (p: string) => bcrypt.hash(p, COST);
export const verifyPassword = (p: string, hash: string) => bcrypt.compare(p, hash);
/** Compared against when the email is unknown, so timing does not reveal which emails exist. */
export const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", COST);
export function passwordProblem(p: string): string | null {
  if (p.length < 10) return "Use at least 10 characters.";
  if (p.length > 200) return "Too long.";
  return null;
}
