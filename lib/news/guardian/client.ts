import "server-only";
import { GuardianSearchSchema, GuardianSectionsSchema, type GuardianResult } from "./schema";

/** Parameter names follow the master prompt (section 6.1). UNCONFIRMED against the official docs, which could not be opened. */
export interface SearchParams {
  q?: string; section?: string; tag?: string; "from-date"?: string; "to-date"?: string; "use-date"?: string;
  "order-by"?: "newest" | "oldest" | "relevance"; page?: number; "page-size"?: number; "show-fields"?: string; "show-tags"?: string;
}

export class GuardianError extends Error {
  constructor(message: string, readonly status?: number, readonly kind: "auth" | "request" | "rate" | "server" | "budget" | "shape" | "network" = "request") { super(message); this.name = "GuardianError"; }
}

export interface ClientOptions {
  apiKey: string; baseUrl?: string; fetchImpl?: typeof fetch; sleep?: (ms: number) => Promise<void>; now?: () => number;
  /** Defaults from the prompt: 1 request a second, 400 a day, 15 minute cache. Unconfirmed against Guardian limits. */
  minIntervalMs?: number; dailyBudget?: number; cacheMs?: number; maxRetries?: number; backoffMs?: number;
}

export const DEFAULT_FIELDS = "headline,trailText,standfirst,byline,thumbnail,wordcount,lastModified,body";

export class GuardianClient {
  private o: Required<Omit<ClientOptions, "apiKey">> & { apiKey: string };
  private chain: Promise<unknown> = Promise.resolve();
  private lastStart = 0;
  private cache = new Map<string, { at: number; data: unknown }>();
  private day = ""; private used = 0;
  /** Raw rate-limit-looking response headers from the latest call. Header names are not confirmed, so none are assumed. */
  lastRateLimit: Record<string, string> = {};

  constructor(opts: ClientOptions) {
    this.o = {
      baseUrl: "https://content.guardianapis.com", fetchImpl: fetch, sleep: (ms) => new Promise((r) => setTimeout(r, ms)), now: () => Date.now(),
      minIntervalMs: 1000, dailyBudget: 400, cacheMs: 15 * 60_000, maxRetries: 3, backoffMs: 1000, ...opts,
    };
  }

  get quota() { this.rollDay(); return { used: this.used, budget: this.o.dailyBudget, remaining: Math.max(0, this.o.dailyBudget - this.used), rateLimitHeaders: this.lastRateLimit }; }
  clearCache() { this.cache.clear(); }

  private rollDay() { const d = new Date(this.o.now()).toISOString().slice(0, 10); if (d !== this.day) { this.day = d; this.used = 0; } }
  private redact(s: string) { return s.split(this.o.apiKey).join("[key]"); }

  private url(path: string, params: Record<string, string | number | undefined>, withKey: boolean) {
    const u = new URL(path.startsWith("/") ? path : `/${path}`, this.o.baseUrl);
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") u.searchParams.set(k, String(v));
    u.searchParams.sort();
    if (withKey) u.searchParams.set("api-key", this.o.apiKey);
    return u;
  }

  /** Serialises requests and spaces their starts by minIntervalMs. */
  private schedule<T>(fn: () => Promise<T>): Promise<T> {
    const run = async () => {
      const wait = this.lastStart + this.o.minIntervalMs - this.o.now();
      if (wait > 0) await this.o.sleep(wait);
      this.lastStart = this.o.now();
      return fn();
    };
    const next = this.chain.then(run, run);
    this.chain = next.catch(() => undefined);
    return next;
  }

  private async get(path: string, params: Record<string, string | number | undefined>): Promise<unknown> {
    const cacheKey = this.url(path, params, false).toString();
    const hit = this.cache.get(cacheKey);
    if (hit && this.o.now() - hit.at < this.o.cacheMs) return hit.data;

    return this.schedule(async () => {
      for (let attempt = 0; ; attempt++) {
        this.rollDay();
        if (this.used >= this.o.dailyBudget) throw new GuardianError(`Daily request budget of ${this.o.dailyBudget} reached. Raise it in settings or wait for tomorrow.`, undefined, "budget");
        this.used++;
        let res: Response;
        try { res = await this.o.fetchImpl(this.url(path, params, true), { headers: { accept: "application/json" }, cache: "no-store" }); }
        catch (e) {
          if (attempt < this.o.maxRetries) { await this.o.sleep(this.o.backoffMs * 2 ** attempt); continue; }
          throw new GuardianError(this.redact(`Could not reach the Guardian API: ${(e as Error).message}`), undefined, "network");
        }
        const rl: Record<string, string> = {};
        res.headers.forEach((v, k) => { if (/rate.?limit|remaining/i.test(k)) rl[k] = v; });
        if (Object.keys(rl).length) this.lastRateLimit = rl;

        if (res.status === 401 || res.status === 403) throw new GuardianError("The Guardian rejected the API key (401/403). Check GUARDIAN_API_KEY and its permissions.", res.status, "auth");
        if (res.status === 400) throw new GuardianError("The Guardian rejected the request as invalid (400). Check the query syntax.", 400, "request");
        if (res.status === 429 || res.status >= 500) {
          if (attempt < this.o.maxRetries) {
            const ra = Number(res.headers.get("retry-after"));
            await this.o.sleep(Number.isFinite(ra) && ra > 0 ? ra * 1000 : this.o.backoffMs * 2 ** attempt);
            continue;
          }
          throw new GuardianError(res.status === 429 ? "Guardian rate limit (429) persisted after retries." : `Guardian server error (${res.status}) persisted after retries.`, res.status, res.status === 429 ? "rate" : "server");
        }
        if (!res.ok) throw new GuardianError(`Unexpected Guardian response (${res.status}).`, res.status);
        let json: unknown;
        try { json = await res.json(); } catch { throw new GuardianError("Guardian returned a response that is not JSON.", res.status, "shape"); }
        this.cache.set(cacheKey, { at: this.o.now(), data: json });
        return json;
      }
    });
  }

  async search(p: SearchParams): Promise<{ results: GuardianResult[]; total: number; pages: number }> {
    const json = await this.get("/search", { "show-fields": DEFAULT_FIELDS, "show-tags": "keyword", "page-size": 20, "order-by": "newest", ...p });
    const parsed = GuardianSearchSchema.safeParse(json);
    if (!parsed.success) throw new GuardianError("Guardian response did not match the expected shape.", undefined, "shape");
    const r = parsed.data.response;
    if (r.status !== "ok") throw new GuardianError(`Guardian reported an error: ${this.redact(r.message ?? r.status)}`, undefined, "request");
    return { results: r.results ?? [], total: r.total ?? r.results?.length ?? 0, pages: r.pages ?? 1 };
  }

  async sections(): Promise<string[]> {
    const parsed = GuardianSectionsSchema.safeParse(await this.get("/sections", {}));
    if (!parsed.success || parsed.data.response.status !== "ok") throw new GuardianError("Could not read the Guardian sections list.", undefined, "shape");
    return (parsed.data.response.results ?? []).map((s) => s.id);
  }

  async item(id: string): Promise<GuardianResult | null> {
    const json = await this.get(`/${id}`, { "show-fields": DEFAULT_FIELDS, "show-tags": "keyword" });
    const parsed = GuardianSearchSchema.safeParse(json);
    if (!parsed.success) throw new GuardianError("Guardian response did not match the expected shape.", undefined, "shape");
    return parsed.data.response.content ?? null;
  }
}

let shared: GuardianClient | null = null;
export function guardianClient(): GuardianClient | null {
  const apiKey = process.env.GUARDIAN_API_KEY;
  if (!apiKey) return null;
  shared ??= new GuardianClient({ apiKey, dailyBudget: Number(process.env.GUARDIAN_DAILY_BUDGET) || 400, minIntervalMs: Number(process.env.GUARDIAN_MIN_INTERVAL_MS) || 1000 });
  return shared;
}
