import { Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma/client";
import { requireAuth } from "@/lib/auth/request";
import { HttpError } from "@/lib/api/http-error";
import { handleRouteError } from "@/lib/api/handle-route-error";
import {
  parseArticleInput,
  slugify,
  uniqueSlug,
} from "@/lib/validation/article";
import { ARTICLE_SUMMARY_SELECT, toArticleSummary } from "./util";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const isAdmin = user.role === Role.ADMIN;
    const sp = req.nextUrl.searchParams;

    const page = Math.max(1, parseInt(sp.get("page") ?? "1", 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, parseInt(sp.get("limit") ?? "20", 10) || 20),
    );

    // Admins see drafts too (unless ?all=false). Everyone else: published only.
    const includeDrafts = isAdmin && sp.get("all") !== "false";
    const where = includeDrafts ? {} : { isPublished: true };

    const [total, rows] = await Promise.all([
      prisma.article.count({ where }),
      prisma.article.findMany({
        where,
        select: ARTICLE_SUMMARY_SELECT,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return NextResponse.json({
      articles: rows.map(toArticleSummary),
      total,
      page,
      limit,
    });
  } catch (e) {
    return handleRouteError(e, "Failed to load articles");
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    if (user.role !== Role.ADMIN) throw new HttpError(403, "Forbidden");

    const body = await req.json().catch(() => null);
    const parsed = parseArticleInput(body);
    if (!parsed.ok || !parsed.data) {
      return NextResponse.json(
        { error: "Validation failed", fields: parsed.errors },
        { status: 400 },
      );
    }
    const data = parsed.data;

    const slugExists = async (s: string) =>
      (await prisma.article.findUnique({
        where: { slug: s },
        select: { id: true },
      })) !== null;

    let slug: string;
    if (data.slug) {
      if (await slugExists(data.slug)) {
        return NextResponse.json(
          {
            error: "Slug already exists",
            fields: { slug: "slug already exists" },
          },
          { status: 409 },
        );
      }
      slug = data.slug;
    } else {
      slug = await uniqueSlug(slugify(data.titleEn), slugExists);
    }

    const created = await prisma.article.create({
      data: {
        slug,
        titleAr: data.titleAr,
        titleEn: data.titleEn,
        excerptAr: data.excerptAr,
        excerptEn: data.excerptEn,
        bodyAr: data.bodyAr,
        bodyEn: data.bodyEn,
        coverImageUrl: data.coverImageUrl,
        coverImageAltAr: data.coverImageAltAr,
        coverImageAltEn: data.coverImageAltEn,
        isPublished: data.isPublished,
        publishedAt: data.isPublished ? new Date() : null,
        authorId: user.userId,
      },
      select: ARTICLE_SUMMARY_SELECT,
    });

    return NextResponse.json(toArticleSummary(created), { status: 201 });
  } catch (e) {
    return handleRouteError(e, "Failed to create article");
  }
}
