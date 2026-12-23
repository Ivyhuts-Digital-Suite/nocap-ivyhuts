export type Pillar = "accommodation" | "rental" | "real-estate" | "international" | "lifestyle" | "company";
export type Market = "SG" | "MY" | "BN" | "UK" | "AU" | "CA" | "US" | "NZ" | "IE" | "GLOBAL";
export type ArticleKind = "news" | "analysis" | "data" | "brief" | "company";
export type FactStatus = "unverified" | "partly-verified" | "verified" | "flagged";
export type PageKind = "front" | "brief" | "section" | "company" | "back";

export type Block =
  | { t: "p"; text: string }
  | { t: "h"; text: string }
  | { t: "quote"; text: string }
  | { t: "list"; items: string[] };

export interface ArticleImage {
  src: string; srcSet?: string; alt: string; caption?: string; credit?: string; width?: number; height?: number;
}

export interface ScoreBreakdown {
  relevance: number; usefulness: number; sourceStrength: number; recency: number; distinctiveness: number; total: number; reasoning?: string;
}

export interface Claim { text: string; status: "actual" | "forecast" | "under-construction" | "unverified"; sourceUrl?: string }

export interface Article {
  id: string; title: string; dek: string;
  /** Our own summary, always kept. */
  summary: string;
  /** Upstream body text. Expires (Guardian terms). */
  blocks: Block[];
  author?: string; source: string; sourceUrl?: string;
  pillar: Pillar; market: Market;
  publishedAt: string; updatedAt?: string;
  image?: ArticleImage;
  readingTime: number;
  /** Editorial weight 1-10, replaced by SOP score once scored. */
  weight: number;
  corroborating: number;
  score?: ScoreBreakdown;
  claims: Claim[]; factStatus: FactStatus;
  tags: string[]; related: string[];
  kind: ArticleKind;
  demo?: boolean;
  /** When upstream text and images must be deleted (Guardian terms; TTL is configurable). */
  contentExpiresAt?: string;
  /** Guardian attribution is required on Guardian stories. */
  attribution?: string;
}

export interface EditionPage {
  id: string; kind: PageKind; number: number; title: string; deck: string; pillar?: Pillar;
  articleIds: string[];
}

export interface Edition {
  date: string; timezone: string; volume: number; number: number; variant: 0 | 1 | 2;
  demo: boolean; pages: EditionPage[]; articles: Record<string, Article>;
  rejected: { title: string; reason: string }[];
  coverage: { pillar: Pillar; count: number }[];
  marketCoverage?: { market: Market; count: number }[];
  notes: string[];
}
