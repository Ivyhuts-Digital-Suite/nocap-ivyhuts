import { z } from "zod";

export const GuardianResultSchema = z.object({
  id: z.string(),
  type: z.string().optional(),
  sectionId: z.string().optional(),
  sectionName: z.string().optional(),
  webPublicationDate: z.string(),
  webTitle: z.string(),
  webUrl: z.string().url(),
  fields: z.record(z.string(), z.string()).optional(),
  tags: z.array(z.object({ id: z.string(), webTitle: z.string().optional() })).optional(),
});
export type GuardianResult = z.infer<typeof GuardianResultSchema>;

export const GuardianSearchSchema = z.object({
  response: z.object({
    status: z.string(),
    message: z.string().optional(),
    total: z.number().optional(),
    pages: z.number().optional(),
    results: z.array(GuardianResultSchema).optional(),
    content: GuardianResultSchema.optional(),
  }),
});

export const GuardianSectionsSchema = z.object({
  response: z.object({ status: z.string(), message: z.string().optional(), results: z.array(z.object({ id: z.string(), webTitle: z.string().optional() })).optional() }),
});
