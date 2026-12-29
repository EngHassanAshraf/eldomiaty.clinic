import { resolveArticleCoverUrl } from "@/lib/storage/article-covers";

export const ARTICLE_SUMMARY_SELECT = {
  id: true,
  slug: true,
  titleAr: true,
  titleEn: true,
  excerptAr: true,
  excerptEn: true,
  coverImageUrl: true,
  coverImageAltAr: true,
  coverImageAltEn: true,
  isPublished: true,
  publishedAt: true,
  viewCount: true,
  createdAt: true,
  updatedAt: true,
  authorId: true,
  author: { select: { name: true } },
} as const;

export const ARTICLE_DETAIL_SELECT = {
  ...ARTICLE_SUMMARY_SELECT,
  bodyAr: true,
  bodyEn: true,
} as const;

type SummaryRow = {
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
  publishedAt: Date | null;
  viewCount: number;
  createdAt: Date;
  updatedAt: Date;
  authorId: string | null;
  author?: { name: string } | null;
};

export function toArticleSummary(row: SummaryRow) {
  const { author, ...rest } = row;
  return {
    ...rest,
    // Stored values may be a storage path; clients always receive a URL.
    coverImageUrl: resolveArticleCoverUrl(row.coverImageUrl),
    authorName: author?.name ?? null,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toArticleDetail(
  row: SummaryRow & { bodyAr: string; bodyEn: string },
) {
  return {
    ...toArticleSummary(row),
    bodyAr: row.bodyAr,
    bodyEn: row.bodyEn,
  };
}
