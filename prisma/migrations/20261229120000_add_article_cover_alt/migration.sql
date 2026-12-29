-- Optional localized alt text for article cover images. Nullable and
-- additive: existing rows read as NULL and fall back to the localized
-- article title as the image alt (see localizedCoverAlt).
ALTER TABLE "articles" ADD COLUMN     "cover_image_alt_ar" VARCHAR(300),
ADD COLUMN     "cover_image_alt_en" VARCHAR(300);
