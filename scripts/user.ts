/* Create a user:      USER_PASSWORD='long password' npm run user:add -- you@example.com "Name" writer [designer,publisher]
 * Change extra roles: npm run user:add -- --extra you@example.com designer,publisher   (use "none" to clear) */
import { eq } from "drizzle-orm";
import { makeDb, migrateDb } from "../lib/db/client";
import { createUser } from "../lib/auth/users";
import { ROLES, users, type Role } from "../lib/db/schema";
import { EXTRA_ROLES } from "../lib/review/workflow";

const args = process.argv.slice(2);
const changing = args[0] === "--extra";
const [email, name, role, extraArg] = changing ? [args[1], "", "", args[2]] : args;
const extra = !extraArg || extraArg === "none" ? [] : extraArg.split(",");
const password = process.env.USER_PASSWORD;
const badExtra = extra.some((x) => !(EXTRA_ROLES as readonly string[]).includes(x));
if (!email || badExtra || (changing ? !extraArg : !name || !ROLES.includes(role as Role) || !password)) {
  console.error(`Usage: USER_PASSWORD=... npm run user:add -- <email> "<name>" <${ROLES.join("|")}> [${EXTRA_ROLES.join(",")}]\n       npm run user:add -- --extra <email> <${EXTRA_ROLES.join(",")}|none>`); process.exit(1);
}
const { db, client } = makeDb(process.env.DATABASE_URL || "file:./data/ivyhuts.db", process.env.DATABASE_AUTH_TOKEN);
await migrateDb(db);
if (changing) {
  const done = await db.update(users).set({ extraRoles: JSON.stringify(extra) }).where(eq(users.email, email.trim().toLowerCase())).returning({ id: users.id });
  console.log(done.length ? `Extra roles for ${email}: ${extra.join(", ") || "none"}` : `No user ${email}`);
} else {
  await createUser(db, { email, name, password: password!, role: role as Role, extraRoles: extra });
  console.log(`Created ${role} ${email}`);
}
client.close();
