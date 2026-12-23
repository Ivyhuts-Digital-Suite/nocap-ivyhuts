/** In-memory sliding-window counters. Per server instance only (see README). */
const hits = new Map<string, number[]>();

export function limitFor(path: string): { max: number; windowMs: number } {
  if (path === "/api/auth/login") return { max: 8, windowMs: 60_000 };
  if (/^\/api\/(export|runs|cron)/.test(path)) return { max: 12, windowMs: 60_000 };
  if (path.startsWith("/api")) return { max: 60, windowMs: 60_000 };
  return { max: 240, windowMs: 60_000 };
}
export function hit(key: string, max: number, windowMs: number, now = Date.now()): { ok: boolean; retryAfter: number } {
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= max) { hits.set(key, arr); return { ok: false, retryAfter: Math.max(1, Math.ceil((windowMs - (now - arr[0])) / 1000)) }; }
  arr.push(now); hits.set(key, arr);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(k);
  return { ok: true, retryAfter: 0 };
}
export const SCANNER_PATH = /(\.php\d?$|\/\.env|\/wp-|\/\.git|phpmyadmin|\/xmlrpc)/i;
export const BAD_UA = /^$|sqlmap|nikto|masscan|nmap|zgrab|acunetix|dirbuster/i;
export const MAX_BODY = 256 * 1024;
/** Creative uploads only. Below the 4.5 MB request limit of serverless hosts. */
export const MAX_UPLOAD = 4 * 1024 * 1024;
