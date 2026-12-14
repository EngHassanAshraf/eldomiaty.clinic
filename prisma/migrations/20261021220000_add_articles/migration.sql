-- Articles.
--
-- The articles workstream's foundation. The previous implementation had
-- hardcoded rows in a client component and a view-count column with no
-- backing data.
--
-- Design notes:
--
--   * `slug` is the public URL key. It is `@unique` so a slug collision is a
--     database error rather than two articles competing for one URL.
--   * `authorId` is nullable with `onDelete: SetNull`, so deleting an admin
--     never cascade-deletes published medical content.
--   * There is **no cover-image upload pipeline**. `coverImageUrl` is a URL
--     or a root-relative path that the admin supplies, and the validation
--     layer restricts it to the clinic's own host.
--   * The Arabic title and body are **required** and the English ones are
--     optional, because the clinic's primary language is Arabic. An article
--     with no English body simply has no English variant — it is not a
--     half-translated article.
--   * `viewCount` is a denormalised counter. It is incremented by a client
--     beacon, never during a server render, because a side effect in render
--     double-counts.
CREATE TABLE "articles" (
    "id" TEXT NOT NULL,
    "slug" VARCHAR(200) NOT NULL,
    "title_ar" VARCHAR(300) NOT NULL,
    "title_en" VARCHAR(300),
    "excerpt_ar" VARCHAR(600),
    "excerpt_en" VARCHAR(600),
    "body_ar" TEXT NOT NULL,
    "body_en" TEXT,
    "cover_image_url" VARCHAR(1024),
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "published_at" TIMESTAMP(3),
    "view_count" INTEGER NOT NULL DEFAULT 0,
    "author_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "articles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "articles_slug_key" ON "articles"("slug");

-- The public listing: published articles, newest first.
CREATE INDEX "articles_is_published_published_at_idx" ON "articles"("is_published", "published_at" DESC);

-- The admin listing: everything, newest first.
CREATE INDEX "articles_created_at_idx" ON "articles"("created_at" DESC);

ALTER TABLE "articles"
    ADD CONSTRAINT "articles_author_id_fkey"
    FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
