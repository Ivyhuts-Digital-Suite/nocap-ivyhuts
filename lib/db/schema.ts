import { sqliteTable, text, integer, real, blob, primaryKey, index } from "drizzle-orm/sqlite-core";

const now = () => new Date().toISOString();
export const ROLES = ["writer", "editor", "approver", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ROLES }).notNull().default("writer"),
  /** SOP roles that sit on top of the four access roles (designer, publisher, content lead, researcher). */
  extraRoles: text("extra_roles").notNull().default("[]"),
  disabled: integer("disabled", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull().$defaultFn(now),
});

export const runs = sqliteTable("runs", {
  id: text("id").primaryKey(),
  startedAt: text("started_at").notNull(),
  finishedAt: text("finished_at"),
  status: text("status", { enum: ["running", "done", "failed"] }).notNull(),
  stage: text("stage").notNull().default("fetch"),
  message: text("message"),
  statsJson: text("stats_json").notNull().default("{}"),
  triggeredBy: text("triggered_by"),
});

export const queries = sqliteTable("queries", {
  id: text("id").primaryKey(),
  label: text("label").notNull(),
  pillar: text("pillar"),
  market: text("market"),
  q: text("q").notNull(),
  sectionsJson: text("sections_json").notNull().default("[]"),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  updatedAt: text("updated_at").notNull().$defaultFn(now),
});

/** Permanent record: ID, URL, headline, date, our own summary, scores. No upstream body text. */
export const stories = sqliteTable("stories", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  url: text("url"),
  source: text("source").notNull(),
  publishedAt: text("published_at").notNull(),
  pillar: text("pillar").notNull(),
  market: text("market").notNull(),
  kind: text("kind").notNull().default("news"),
  summary: text("summary").notNull(),
  weight: real("weight").notNull().default(5),
  scoreJson: text("score_json"),
  factStatus: text("fact_status").notNull().default("unverified"),
  metaJson: text("meta_json").notNull().default("{}"),
  firstSeenAt: text("first_seen_at").notNull().$defaultFn(now),
}, (t) => [index("stories_published_idx").on(t.publishedAt)]);

/** Expiring Guardian text and images. A cleanup job deletes rows past expires_at. */
export const storyContent = sqliteTable("story_content", {
  storyId: text("story_id").primaryKey().references(() => stories.id, { onDelete: "cascade" }),
  dek: text("dek").notNull().default(""),
  blocksJson: text("blocks_json").notNull().default("[]"),
  imageJson: text("image_json"),
  expiresAt: text("expires_at").notNull(),
}, (t) => [index("story_content_expires_idx").on(t.expiresAt)]);

export const sources = sqliteTable("sources", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  storyId: text("story_id").notNull().references(() => stories.id, { onDelete: "cascade" }),
  publisher: text("publisher").notNull(),
  title: text("title"),
  url: text("url").notNull(),
  publishedAt: text("published_at"),
  eventDate: text("event_date"),
  tier: integer("tier").notNull().default(3),
  confirms: text("confirms"),
});

export const claims = sqliteTable("claims", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  storyId: text("story_id").notNull().references(() => stories.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  url: text("url"),
  evidence: text("evidence"),
  status: text("status").notNull().default("unverified"),
});

export const editions = sqliteTable("editions", {
  date: text("date").primaryKey(),
  variant: integer("variant").notNull(),
  timezone: text("timezone").notNull(),
  demo: integer("demo", { mode: "boolean" }).notNull().default(false),
  notesJson: text("notes_json").notNull().default("[]"),
  rejectedJson: text("rejected_json").notNull().default("[]"),
  runId: text("run_id"),
  createdAt: text("created_at").notNull().$defaultFn(now),
});

export const editionStories = sqliteTable("edition_stories", {
  editionDate: text("edition_date").notNull().references(() => editions.date, { onDelete: "cascade" }),
  storyId: text("story_id").notNull().references(() => stories.id, { onDelete: "cascade" }),
  rank: integer("rank").notNull(),
}, (t) => [primaryKey({ columns: [t.editionDate, t.storyId] })]);

/** Every tracker field from SOP section 13. */
export const drafts = sqliteTable("drafts", {
  id: text("id").primaryKey(),
  storyId: text("story_id").references(() => stories.id),
  workingTitle: text("working_title").notNull(),
  pillar: text("pillar"), audience: text("audience"), market: text("market"), objective: text("objective"),
  format: text("format"),
  sourcePublisher: text("source_publisher"), sourceUrl: text("source_url"), sourcePublishedAt: text("source_published_at"),
  verificationNotes: text("verification_notes"), keyFacts: text("key_facts"), caveats: text("caveats"),
  caption: text("caption").notNull().default(""), hashtags: text("hashtags").notNull().default("[]"),
  creativeDirection: text("creative_direction"), creativeFile: text("creative_file"), altText: text("alt_text"), cta: text("cta"),
  writerId: text("writer_id"), designerId: text("designer_id"), reviewerId: text("reviewer_id"), approverId: text("approver_id"),
  status: text("status", { enum: ["draft", "in_review", "changes_required", "approved", "published", "rejected", "on_hold"] }).notNull().default("draft"),
  plannedDate: text("planned_date"), actualDate: text("actual_date"), liveUrl: text("live_url"),
  /** Hash of the exact caption + creative the approver approved (SOP: approve the exact final version). */
  approvedHash: text("approved_hash"),
  correctionsOrReason: text("corrections_or_reason"),
  scoreJson: text("score_json"),
  createdAt: text("created_at").notNull().$defaultFn(now), updatedAt: text("updated_at").notNull().$defaultFn(now),
});

export const draftRevisions = sqliteTable("draft_revisions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  draftId: text("draft_id").notNull().references(() => drafts.id, { onDelete: "cascade" }),
  caption: text("caption").notNull(), editorId: text("editor_id"), note: text("note"),
  createdAt: text("created_at").notNull().$defaultFn(now),
});

export const reviews = sqliteTable("reviews", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  draftId: text("draft_id").notNull().references(() => drafts.id, { onDelete: "cascade" }),
  reviewerId: text("reviewer_id"), decision: text("decision").notNull(), checklistJson: text("checklist_json").notNull().default("{}"), comment: text("comment"),
  createdAt: text("created_at").notNull().$defaultFn(now),
});

export const assets = sqliteTable("assets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  draftId: text("draft_id").references(() => drafts.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), path: text("path").notNull(), data: blob("data", { mode: "buffer" }), filename: text("filename"), rightsConfirmed: integer("rights_confirmed", { mode: "boolean" }).notNull().default(false), rightsNote: text("rights_note"),
  createdAt: text("created_at").notNull().$defaultFn(now),
});

export const metrics = sqliteTable("metrics", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  draftId: text("draft_id").notNull().references(() => drafts.id, { onDelete: "cascade" }),
  impressions: integer("impressions"), reactions: integer("reactions"), comments: integer("comments"), reposts: integer("reposts"), linkClicks: integer("link_clicks"), enquiries: integer("enquiries"),
  recordedAt: text("recorded_at").notNull().$defaultFn(now), recordedBy: text("recorded_by"),
});

export const companyUpdates = sqliteTable("company_updates", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(), body: text("body").notNull(), market: text("market"), datedOn: text("dated_on").notNull(), enteredBy: text("entered_by"),
  createdAt: text("created_at").notNull().$defaultFn(now),
});

export const settings = sqliteTable("settings", { key: text("key").primaryKey(), valueJson: text("value_json").notNull() });

export const auditLog = sqliteTable("audit_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  at: text("at").notNull().$defaultFn(now), userId: text("user_id"), action: text("action").notNull(), detail: text("detail"),
});
