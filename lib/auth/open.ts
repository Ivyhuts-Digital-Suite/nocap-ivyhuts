/**
 * Login is OFF by default for a copy running on one computer. It is on when REQUIRE_LOGIN=true,
 * and always on Vercel unless REQUIRE_LOGIN=false is set on purpose.
 */
export function loginRequired(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.REQUIRE_LOGIN === "true") return true;
  if (env.REQUIRE_LOGIN === "false") return false;
  return !!env.VERCEL;
}
/** With login off, only requests addressed to this computer are answered (also stops DNS-rebinding). */
export const isLocalHost = (host: string) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host);
