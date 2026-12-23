import type { Article, Edition, Pillar } from "@/lib/types";

export interface NewsProvider {
  getTopStories(limit?: number): Promise<Article[]>;
  getByCategory(pillar: Pillar): Promise<Article[]>;
  search(q: string): Promise<Article[]>;
  getArticle(id: string): Promise<Article | null>;
  getEdition(date?: string): Promise<Edition>;
}
