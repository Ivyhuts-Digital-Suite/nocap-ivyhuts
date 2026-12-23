import crypto from "node:crypto";
import type { Role } from "@/lib/db/schema";

export type DraftStatus = "draft" | "in_review" | "changes_required" | "approved" | "published" | "rejected" | "on_hold";

/**
 * PLACEHOLDER checklist. The SOP v1.3 checklist text was not available to the builder: it is derived from rules in the build prompt.
 * Replace the wording with the SOP's own items. Every item must be ticked before approval.
 */
export const CHECKLIST: { id: string; label: string }[] = [
  { id: "source", label: "Every figure is traced to a primary or authoritative source, and the link works." },
  { id: "dates", label: "Source date and event date are stated and current." },
  { id: "labels", label: "Figures are labelled actual, under construction or forecast." },
  { id: "conditional", label: "Rent and market effects are conditional; supply figures are not used alone to judge adequacy." },
  { id: "own-words", label: "Written in our own words; no copied passages." },
  { id: "company", label: "Company claims are only the approved message, and only for a market where it is allowed." },
  { id: "terms", label: "Terms such as PBSA are defined on first use." },
  { id: "brand", label: "Creative follows the brand reference and HUTSY dossier. No invented mascot." },
  { id: "alt", label: "Alt text is written for the creative." },
  { id: "tone", label: "No banned words; tone matches the SOP." },
];

/** SOP roles held on top of an access role. */
export const EXTRA_ROLES = ["designer", "publisher"] as const;
export const canUploadCreative = (a: { role: Role; extra?: string[] }) => a.role !== "writer" || !!a.extra?.includes("designer");

export type Action = "submit" | "request_changes" | "approve" | "reject" | "hold" | "reopen" | "publish";

const MIN_ROLE: Record<Action, Role> = { submit: "writer", request_changes: "editor", approve: "approver", reject: "editor", hold: "editor", reopen: "editor", publish: "editor" };
const FROM: Record<Action, DraftStatus[]> = {
  submit: ["draft", "changes_required"], request_changes: ["in_review"], approve: ["in_review"],
  reject: ["draft", "in_review", "changes_required", "on_hold"], hold: ["draft", "in_review", "changes_required"],
  reopen: ["on_hold", "rejected", "approved"], publish: ["approved"],
};
const TO: Record<Action, DraftStatus> = { submit: "in_review", request_changes: "changes_required", approve: "approved", reject: "rejected", hold: "on_hold", reopen: "draft", publish: "published" };
const RANK: Record<Role, number> = { writer: 1, editor: 2, approver: 3, admin: 4 };

/** The exact text and creative an approver signs off. Any change gives a different hash. */
export function contentHash(d: { caption: string; creativeDirection?: string | null; creativeFile?: string | null; altText?: string | null }): string {
  return crypto.createHash("sha256").update(JSON.stringify([d.caption, d.creativeDirection ?? "", d.creativeFile ?? "", d.altText ?? ""])).digest("hex");
}

export interface TransitionInput {
  action: Action; actor: { id: string; role: Role; extra?: string[] };
  draft: { status: DraftStatus; writerId: string | null; caption: string; creativeDirection?: string | null; creativeFile?: string | null; altText?: string | null; approvedHash: string | null; liveUrl?: string | null };
  checklist?: Record<string, boolean>; comment?: string; liveUrl?: string; lintErrors: number;
}
export type TransitionResult = { ok: true; to: DraftStatus; hash?: string } | { ok: false; error: string };

export function transition(i: TransitionInput): TransitionResult {
  const { action, actor, draft } = i;
  // A publisher may mark an approved draft as posted without being an editor.
  const asPublisher = action === "publish" && !!actor.extra?.includes("publisher");
  if (!asPublisher && RANK[actor.role] < RANK[MIN_ROLE[action]]) return { ok: false, error: `Your role cannot ${action.replace("_", " ")}.` };
  if (!FROM[action].includes(draft.status)) return { ok: false, error: `A draft that is "${draft.status.replace("_", " ")}" cannot ${action.replace("_", " ")}.` };
  const needsReason = action === "request_changes" || action === "reject" || action === "hold";
  if (needsReason && !(i.comment ?? "").trim()) return { ok: false, error: "A reason is required." };
  if (action === "submit" && !draft.caption.trim()) return { ok: false, error: "The caption is empty." };
  if (action === "approve") {
    if (draft.writerId && draft.writerId === actor.id && actor.role !== "admin") return { ok: false, error: "You wrote this draft; someone else must approve it." };
    if (i.lintErrors > 0) return { ok: false, error: `${i.lintErrors} lint error(s) must be fixed before approval.` };
    const missing = CHECKLIST.filter((c) => !i.checklist?.[c.id]);
    if (missing.length) return { ok: false, error: `Checklist incomplete: ${missing.map((m) => m.id).join(", ")}.` };
    return { ok: true, to: "approved", hash: contentHash(draft) };
  }
  if (action === "publish") {
    if (!draft.approvedHash || draft.approvedHash !== contentHash(draft)) return { ok: false, error: "The text changed after approval. It must be approved again." };
    if (!/^https?:\/\//.test(i.liveUrl ?? "")) return { ok: false, error: "Paste the live LinkedIn post link. This app never posts for you." };
  }
  return { ok: true, to: TO[action] };
}

/** Editing an approved draft withdraws the approval. Published, rejected drafts are locked. */
export function editEffect(status: DraftStatus): { allowed: boolean; to?: DraftStatus; clearApproval?: boolean } {
  if (status === "published" || status === "rejected") return { allowed: false };
  if (status === "approved") return { allowed: true, to: "in_review", clearApproval: true };
  return { allowed: true };
}
