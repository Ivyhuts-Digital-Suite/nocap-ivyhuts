import { z } from "zod";

export const STATUS = z.enum(["actual", "forecast", "under-construction", "unverified"]);

/** Output of the research call. Only what the model found at primary sources; never Guardian text. */
export const researchNotes = z.object({
  usable: z.boolean(),
  unusableReason: z.string().default(""),
  sources: z.array(z.object({
    publisher: z.string(), title: z.string().default(""), url: z.string().url(),
    publishedAt: z.string().default(""), eventDate: z.string().default(""),
    tier: z.number().int().min(1).max(3), confirms: z.string().default(""),
  })).max(8),
  facts: z.array(z.object({
    text: z.string().min(3), status: STATUS, sourceUrl: z.string().default(""), evidence: z.string().default(""),
  })).max(12),
  conflicts: z.array(z.string()).default([]),
  rubric: z.object({
    relevance: z.number(), usefulness: z.number(), sourceStrength: z.number(), recency: z.number(), distinctiveness: z.number(), reasoning: z.string().default(""),
  }),
  highPriorityOfficial: z.boolean().default(false),
  officialReason: z.string().default(""),
  notes: z.string().default(""),
});
export type ResearchNotes = z.infer<typeof researchNotes>;

/** Output of the writing call (section 10). The caption is composed in code from these parts. */
export const postPackage = z.object({
  workingTitle: z.string().min(3),
  audience: z.string(), objective: z.string(), format: z.string(),
  hook: z.string().min(5), story: z.string().min(5), facts: z.string().min(5), conclusion: z.string().min(5),
  advertise: z.string().default(""),
  sourceLine: z.object({ publisher: z.string(), url: z.string().url(), date: z.string() }),
  hashtags: z.array(z.string()).max(8),
  keyFacts: z.array(z.object({ text: z.string(), status: STATUS, sourceUrl: z.string().default("") })).max(10),
  caveats: z.array(z.string()).default([]),
  verificationNotes: z.string().default(""),
  creativeDirection: z.string().default(""),
  altText: z.string().default(""),
  cta: z.string().default(""),
});
export type PostPackage = z.infer<typeof postPackage>;
