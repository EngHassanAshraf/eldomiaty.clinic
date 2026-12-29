-- Every published article must carry a full English variant (title,
-- excerpt, body), so the English columns become NOT NULL. Excerpt
-- non-emptiness is enforced by the validation layer; this migration
-- only guarantees presence. Apply only after verifying no row has NULL
-- in these columns (checked before this migration was authored).
ALTER TABLE "articles" ALTER COLUMN "title_en" SET NOT NULL,
ALTER COLUMN "excerpt_en" SET NOT NULL,
ALTER COLUMN "body_en" SET NOT NULL;
