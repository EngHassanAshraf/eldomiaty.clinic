import { apiFetch } from "./client";

/**
 * The admin articles API client.
 *
 * The **public** article list does not go through this module: the public
 * page is a server component and queries Prisma directly, so a crawler's
 * first request already contains the content. A client-side fetch would
 * serve an empty shell to the crawler.
 */

export interface ArticleSummary {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  excerptAr: string | null;
  excerptEn: string;
  coverImageUrl: string | null;
  coverImageAltAr: string | null;
  coverImageAltEn: string | null;
  isPublished: boolean;
  publishedAt: string | null;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
  authorId: string | null;
  authorName: string | null;
}

export interface ArticleDetail extends ArticleSummary {
  bodyAr: string;
  bodyEn: string;
}

export interface ArticleListResponse {
  articles: ArticleSummary[];
  total: number;
  page: number;
  limit: number;
}

export interface ArticleInput {
  titleAr: string;
  titleEn: string;
  excerptAr?: string | null;
  excerptEn: string;
  bodyAr: string;
  bodyEn: string;
  slug?: string | null;
  coverImageUrl?: string | null;
  coverImageAltAr?: string | null;
  coverImageAltEn?: string | null;
  isPublished?: boolean;
}

export const articlesApi = {
  list: (params: { page?: number; limit?: number; all?: boolean } = {}) => {
    const query = new URLSearchParams();
    if (params.page !== undefined) query.set("page", String(params.page));
    if (params.limit !== undefined) query.set("limit", String(params.limit));
    if (params.all !== undefined) query.set("all", String(params.all));

    const suffix = query.toString() ? `?${query.toString()}` : "";
    return apiFetch<ArticleListResponse>(`/articles${suffix}`);
  },

  get: (id: string) => apiFetch<ArticleDetail>(`/articles/${id}`),

  create: (input: ArticleInput) =>
    apiFetch<ArticleSummary>("/articles", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  update: (id: string, input: Partial<ArticleInput>) =>
    apiFetch<ArticleSummary>(`/articles/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),

  remove: (id: string) =>
    apiFetch<void>(`/articles/${id}`, {
      method: "DELETE",
    }),

  /** Uploads a cover image; returns the storage path to store on the article. */
  uploadCover: (file: File) => {
    const form = new FormData();
    form.set("file", file);
    return apiFetch<{ path: string; url: string | null }>("/articles/cover", {
      method: "POST",
      body: form,
    });
  },

  /** Deletes a previously uploaded (not yet saved) cover object. */
  deleteCover: (path: string) =>
    apiFetch<void>(`/articles/cover?path=${encodeURIComponent(path)}`, {
      method: "DELETE",
    }),
};
