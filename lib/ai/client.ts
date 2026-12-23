import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import type { AiConfig } from "@/lib/ai/config";

export class AiError extends Error {
  constructor(message: string, readonly kind: "auth" | "rate" | "bad-request" | "server" | "refusal" | "truncated" | "invalid" | "network" | "limit") { super(message); this.name = "AiError"; }
}

export interface CallResult { text: string; inputTokens: number; outputTokens: number; searches: number; continuations: number }

type StreamParams = Parameters<Anthropic["beta"]["messages"]["stream"]>[0];
type Msg = Anthropic.Beta.BetaMessage;

let cached: { key: string; client: Anthropic } | null = null;
export function anthropicClient(c: AiConfig): Anthropic | null {
  if (!c.apiKey) return null;
  if (cached?.key !== c.apiKey) cached = { key: c.apiKey, client: new Anthropic({ apiKey: c.apiKey, maxRetries: 2 }) };
  return cached.client;
}

/** Turn SDK exceptions into short messages that never contain the key or request bodies. */
export function toAiError(e: unknown): AiError {
  if (e instanceof AiError) return e;
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return new AiError("The Claude API key was rejected.", "auth");
  if (e instanceof Anthropic.RateLimitError) return new AiError("The Claude API is rate limiting requests. Try again later.", "rate");
  if (e instanceof Anthropic.BadRequestError) return new AiError(`The Claude API rejected the request: ${String(e.message).slice(0, 200)}`, "bad-request");
  if (e instanceof Anthropic.APIConnectionError) return new AiError("Could not reach the Claude API.", "network");
  if (e instanceof Anthropic.APIError) return new AiError(`Claude API error ${e.status ?? ""}.`, "server");
  return new AiError("Unexpected AI error.", "server");
}

const webTools = (c: AiConfig) => [
  { type: c.searchTool, name: "web_search", max_uses: c.maxSearches },
  { type: c.fetchTool, name: "web_fetch", max_uses: c.maxFetches },
];

function textOf(m: Msg): string { return m.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join(""); }
function searchesOf(m: Msg): number {
  const u = (m.usage as unknown as { server_tool_use?: { web_search_requests?: number } }).server_tool_use;
  return u?.web_search_requests ?? 0;
}

/**
 * One request. Streams (long outputs), checks stop_reason first, handles pause_turn by resuming,
 * and treats server-tool errors (returned inside tool_result blocks, HTTP 200) as notes, not exceptions.
 * No prefill. No forced tool_choice. Server-side fallback is on.
 */
async function run(client: Anthropic, c: AiConfig, p: { system: string; user: string; web: boolean; format?: ReturnType<typeof zodOutputFormat>; maxTokens: number }): Promise<CallResult> {
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: p.user }];
  let inputTokens = 0, outputTokens = 0, searches = 0, continuations = 0;
  for (;;) {
    const params = {
      model: c.model, max_tokens: p.maxTokens, system: p.system, messages,
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      output_config: { effort: c.effort, ...(p.format ? { format: p.format } : {}) },
      ...(p.web ? { tools: webTools(c) } : {}),
    } as unknown as StreamParams;
    let msg: Msg;
    try { msg = await client.beta.messages.stream(params).finalMessage(); } catch (e) { throw toAiError(e); }
    inputTokens += msg.usage.input_tokens; outputTokens += msg.usage.output_tokens; searches += searchesOf(msg);
    switch (msg.stop_reason) {
      case "refusal": throw new AiError("The model declined this request.", "refusal");
      case "max_tokens": throw new AiError("The model ran out of room before finishing.", "truncated");
      case "pause_turn":
        if (++continuations > c.maxContinuations) throw new AiError("Research took too many continuation steps.", "truncated");
        messages.push({ role: "assistant", content: msg.content as Anthropic.Beta.BetaContentBlockParam[] });
        continue;
      default:
        return { text: textOf(msg), inputTokens, outputTokens, searches, continuations };
    }
  }
}

/** Research call: web tools on (if enabled), JSON reply parsed and validated by the caller. */
export const callResearch = (client: Anthropic, c: AiConfig, system: string, user: string) =>
  run(client, c, { system, user, web: c.webResearch, maxTokens: 16000 });

/** Writing call: no web tools, structured output from the saved verified notes only. */
export const callWriter = (client: Anthropic, c: AiConfig, system: string, user: string, schema: z.ZodType) =>
  run(client, c, { system, user, web: false, format: zodOutputFormat(schema), maxTokens: 16000 });

/** Pull the JSON object out of a reply (tolerates a code fence or stray prose). */
export function extractJson(text: string): unknown {
  const t = text.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fence ? fence[1] : t;
  const a = body.indexOf("{"), b = body.lastIndexOf("}");
  if (a < 0 || b < a) throw new AiError("The model did not return JSON.", "invalid");
  try { return JSON.parse(body.slice(a, b + 1)); } catch { throw new AiError("The model returned malformed JSON.", "invalid"); }
}
