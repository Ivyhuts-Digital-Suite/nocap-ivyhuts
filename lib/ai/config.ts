import "server-only";

/** All AI settings in one place. Values come from the environment; nothing is hard-wired to a secret. */
export interface AiConfig {
  apiKey: string | undefined;
  model: string;
  effort: "low" | "medium" | "high" | "xhigh" | "max";
  webResearch: boolean;
  /** When false (default), no Guardian body or trail text is sent to the model. */
  guardianAiProcessing: boolean;
  searchTool: string; fetchTool: string;
  maxSearches: number; maxFetches: number;
  maxContinuations: number;
  dailyCallLimit: number; dailyCostLimitUsd: number;
  /** USD per million tokens. Estimates for the cost log only: confirm against the current price list. */
  priceInPerM: number; priceOutPerM: number; priceSearch: number;
  shortlist: number; maxSelected: number; threshold: number;
}

const num = (v: string | undefined, d: number) => { const n = Number(v); return Number.isFinite(n) && v !== undefined && v !== "" ? n : d; };
const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;

export function aiConfig(env: NodeJS.ProcessEnv = process.env): AiConfig {
  const effort = EFFORTS.find((e) => e === env.ANTHROPIC_EFFORT) ?? "high";
  return {
    apiKey: env.ANTHROPIC_API_KEY || undefined,
    model: env.ANTHROPIC_MODEL || "claude-opus-5-5",
    effort,
    webResearch: env.ENABLE_WEB_RESEARCH !== "false",
    guardianAiProcessing: env.GUARDIAN_AI_PROCESSING === "true",
    // The prompt named *_20260209; the current docs list *_20260318. Override with the env vars if the API rejects one.
    searchTool: env.ANTHROPIC_WEB_SEARCH_TOOL || "web_search_20260318",
    fetchTool: env.ANTHROPIC_WEB_FETCH_TOOL || "web_fetch_20260318",
    maxSearches: num(env.AI_MAX_SEARCHES_PER_STORY, 4), maxFetches: num(env.AI_MAX_FETCHES_PER_STORY, 4),
    maxContinuations: num(env.AI_MAX_CONTINUATIONS, 4),
    dailyCallLimit: num(env.AI_DAILY_CALL_LIMIT, 60), dailyCostLimitUsd: num(env.AI_DAILY_COST_LIMIT_USD, 25),
    priceInPerM: num(env.AI_PRICE_IN_PER_M, 4), priceOutPerM: num(env.AI_PRICE_OUT_PER_M, 20), priceSearch: num(env.AI_PRICE_PER_SEARCH, 0.01),
    shortlist: num(env.AI_SHORTLIST, 20), maxSelected: num(env.AI_MAX_SELECTED, 5), threshold: num(env.AI_SCORE_THRESHOLD, 7),
  };
}
export const aiEnabled = (c = aiConfig()) => !!c.apiKey;
