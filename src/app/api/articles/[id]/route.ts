import { Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma/client";
import { requireAuth } from "@/lib/auth/request";
import { HttpError } from "@/lib/api/http-error";
import { handleRouteError } from "@/lib/api/handle-route-error";
import {
  parseArticleInput,
  slugify,
  isAutoSlug,
  uniqueSlug,
} from "@/lib/validation/article";
import {
  ARTICLE_SUMMARY_SELECT,
  ARTICLE_DETAIL_SELECT,
  toArticleSummary,
  toArticleDetail,
} from "../util";
import { deleteStoredArticleCover } from "@/lib/storage/article-covers";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireAuth(req);
    const { id } = await params;

    const row = await prisma.article.findUnique({
      where: { id },
      select: ARTICLE_DETAIL_SELECT,
    });
    if (!row || (!row.isPublished && user.role !== Role.ADMIN)) {
      throw new HttpError(404, "Not found");
    }
    return NextResponse.json(toArticleDetail(row));
  } catch (e) {
    return handleRouteError(e, "Failed to load article");
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireAuth(req);
    if (user.role !== Role.ADMIN) throw new HttpError(403, "Forbidden");
    const { id } = await params;

    const body = await req.json().catch(() => null);
    const parsed = parseArticleInput(body, { partial: true });
    if (!parsed.ok || !parsed.data) {
      return NextResponse.json(
        { error: "Validation failed", fields: parsed.errors },
        { status: 400 },
      );
    }

    const existing = await prisma.article.findUnique({
      where: { id },
      select: {
        id: true,
        slug: true,
        isPublished: true,
        publishedAt: true,
        titleEn: true,
        excerptEn: true,
        bodyEn: true,
        coverImageUrl: true,
      },
    });
    if (!existing) throw new HttpError(404, "Not found");

    // Only touch the fields the client actually sent.
    const sent = body as Record<string, unknown>;
    const data = parsed.data as unknown as Record<string, unknown>;
    const update: Record<string, unknown> = {};
    for (const key of [
      "titleAr",
      "titleEn",
      "excerptAr",
      "excerptEn",
      "bodyAr",
      "bodyEn",
      "coverImageUrl",
      "coverImageAltAr",
      "coverImageAltEn",
      "isPublished",
    ]) {
      if (key in sent) update[key] = data[key];
    }

    if (typeof data.slug === "string" && data.slug !== existing.slug) {
      const taken = await prisma.article.findUnique({
        where: { slug: data.slug },
        select: { id: true },
      });
      if (taken) {
        return NextResponse.json(
          {
            error: "Slug already exists",
            fields: { slug: "slug already exists" },
          },
          { status: 409 },
        );
      }
      update.slug = data.slug;
    }

    // A never-published article's auto-generated slug follows its English title.
    const neverPublished =
      !existing.isPublished && existing.publishedAt === null;
    const newTitleEn =
      typeof update.titleEn === "string" ? update.titleEn : null;
    if (
      update.slug === undefined &&
      update.isPublished !== true &&
      neverPublished &&
      newTitleEn &&
      newTitleEn !== existing.titleEn &&
      isAutoSlug(existing.slug, existing.titleEn)
    ) {
      const taken = async (s: string) =>
        (await prisma.article.findFirst({
          where: { slug: s, NOT: { id } },
          select: { id: true },
        })) !== null;
      update.slug = await uniqueSlug(slugify(newTitleEn), taken);
    }

    if ("isPublished" in update) {
      // The first publication stamps the date. Unpublishing keeps it, so a
      // re-publication does not rewrite the article's history.
      if (update.isPublished === true && existing.publishedAt === null) {
        update.publishedAt = new Date();
      }
    }

    // Publish gate: an article may only go live complete in both
    // languages. A partial edit may leave gaps, but publishing merges
    // the stored row with this update and refuses while any required
    // English field is blank. (The columns are NOT NULL, but a legacy
    // row can still hold an empty string.)
    if (update.isPublished === true) {
      const merged = { ...existing, ...update } as Record<string, unknown>;
      const missing: Record<string, string> = {};
      for (const key of ["titleEn", "excerptEn", "bodyEn"] as const) {
        const v = merged[key];
        if (typeof v !== "string" || !v.trim()) {
          missing[key] = `${key} is required`;
        }
      }
      if (Object.keys(missing).length > 0) {
        return NextResponse.json(
          { error: "Validation failed", fields: missing },
          { status: 400 },
        );
      }
    }

    const updated = await prisma.article.update({
      where: { id },
      data: update,
      select: ARTICLE_SUMMARY_SELECT,
    });

    // Cover replaced/removed: delete the previous stored object now that
    // the row no longer references it. Best-effort — the update already
    // succeeded, and an orphaned object is cheaper than a failed save.
    if (
      "coverImageUrl" in update &&
      existing.coverImageUrl &&
      existing.coverImageUrl !== update.coverImageUrl
    ) {
      try {
        await deleteStoredArticleCover(existing.coverImageUrl);
      } catch (e) {
        console.error("Failed to delete replaced article cover", e);
      }
    }

    return NextResponse.json(toArticleSummary(updated));
  } catch (e) {
    return handleRouteError(e, "Failed to update article");
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireAuth(req);
    if (user.role !== Role.ADMIN) throw new HttpError(403, "Forbidden");
    const { id } = await params;

    const existing = await prisma.article.findUnique({
      where: { id },
      select: { id: true, coverImageUrl: true },
    });
    if (!existing) throw new HttpError(404, "Not found");

    await prisma.article.delete({ where: { id } });

    try {
      await deleteStoredArticleCover(existing.coverImageUrl);
    } catch (e) {
      console.error("Failed to delete article cover on article delete", e);
    }

    return new NextResponse(null, { status: 204 });
  } catch (e) {
    return handleRouteError(e, "Failed to delete article");
  }
}
