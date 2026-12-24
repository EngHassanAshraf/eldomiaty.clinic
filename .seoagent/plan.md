# SEO Enhancement Plan — Eldomiaty Clinic

Date: 2026-12-21 · Baseline commit: `2eacac5` · Live host: `eldomiatyclinic.vercel.app` (HTTP 200)
Canonical host in code: `https://eldomiaty.clinic` — **still NXDOMAIN/unbought (owner-confirmed 2026-12-17, re-verified 2026-12-21)**
Source audit: `.seoagent/audit/latest.md` (item IDs below refer to its checkboxes)

Goal: take the site from "well-protected but pointing at a dead host with duplicate metadata" to "canonical domain live, unique metadata per public page, DB-driven sitemap, rich schema, service/branch landing pages, and a measurable Search Console loop" — without weakening the existing privacy layering (robots + noindex + middleware).

## Ground rules

- **Privacy first:** nothing under `/dashboard`, `/profile`, `/files`, `/payment`, `/settings`, `/api/`, or a token route (`/reset-password`, `/verify-email`, `/forgot-password`) may become indexable in any step. The 3-layer protection in `src/app/robots.ts`, `src/lib/seo/*`, `src/middleware.ts` stays.
- **No fabricated trust signals:** credential/membership claims (`SchemaOrg.tsx:74-83`), Hero stats (`Hero.tsx:22-27`) and testimonials are verified or softened before enrichment — never amplified.
- **One commit per phase** (Phase 4 may split), Conventional Commits, full test suite green before each (`npm test`), each phase verified live before the next starts.
- **Domain gating:** code phases can be prepared any time; nothing that *advertises* the canonical host to crawlers goes live before Phase 0 step 2 completes (domain resolves). Note: `0a447b2` already deployed canonical/OG/sitemap pointing at `eldomiaty.clinic` — Phase 0 is therefore urgent, not optional.

---

## Phase 0 — Domain cutover + Search Console bootstrap (owner actions + verification)

Owner-only steps; code already in place. No code changes in this phase except env.

1. **Buy `eldomiaty.clinic`** at any registrar.
2. **Connect in Vercel** (Project → Settings → Domains): add `eldomiaty.clinic` as primary, `www.eldomiaty.clinic` redirecting to apex. Configure DNS at registrar: apex `A 76.76.21.21`, `www` `CNAME cname.vercel-dns.com` (confirm exact values in Vercel's dialog). Wait for Vercel verification + DNS propagation (check with `Resolve-DnsName eldomiaty.clinic` / `curl -I https://eldomiaty.clinic/`).
3. **Set production env:** `NEXT_PUBLIC_APP_URL=https://eldomiaty.clinic` (email links are built from it in `src/lib/notifications/issue.ts`), plus the existing secrets checklist in `README.md`; run `npx prisma migrate deploy` against production `DIRECT_URL` if not already applied.
4. **Verify live (checklist):** homepage + article canonicals on apex host; `robots.txt` sitemap line; `sitemap.xml` locs; `www` → apex redirect; HTTPS/HSTS header present (already `Strict-Transport-Security` on Vercel responses).
5. **Search Console (create from scratch):** domain property for `eldomiaty.clinic` (DNS TXT at registrar) **and/or** URL-prefix property on `eldomiatyclinic.vercel.app` — the HTML file `/google6774cd656a824db1.html` is already live (200 verified 2026-12-17) so the URL-prefix property can verify immediately; submit `https://eldomiaty.clinic/sitemap.xml` after cutover; run coverage check and submit removal requests for any indexed private/token URLs.

**Exit criteria:** `https://eldomiaty.clinic/` returns 200; all canonical/OG/sitemap URLs resolve; GSC property verified; coverage report baselined in `.seoagent/audit/latest.md`.

---

## Phase 1 — Metadata foundation (quick wins, code only)

Files: `src/app/layout.tsx`, new `src/app/articles/page.tsx` metadata, `src/app/appointments/layout.tsx` (new), new `src/lib/seo/site.ts` (shared constants if needed).

1. **Add `metadataBase: new URL('https://eldomiaty.clinic')`** to root metadata (`layout.tsx:26`). Audit item: `high` metadataBase. This stops relative canonicals (auth layouts at `login/layout.tsx:13` etc.) resolving against the `*.vercel.app` deployment host.
2. **Self-canonicals:** `/` (`alternates.canonical: '/'`), `/articles`, and paginated `/articles?page=N` (self-canonical per page, in a new `generateMetadata` in `src/app/articles/page.tsx` — currently a plain async page component with no metadata export, inheriting the homepage title).
3. **`/appointments` containment:** new `src/app/appointments/layout.tsx` exporting `NOINDEX_METADATA` from `src/lib/seo/private-metadata.ts` (same pattern as `dashboard/layout.tsx:10`). Anonymous render is a "Coming Soon" card (`appointments/page.tsx:61-73`); until booking launches it must not compete. Revisit only when a real booking page exists (Phase 3 note).
4. **Homepage title/description rewrite** (`layout.tsx:27-29`): drop the superlative «اشطر دكتور», lead with specialty + name, description ≤160 chars with cities + call action; **delete `keywords` meta** (`layout.tsx:30-31`, ignored by Google).
5. **OG/Twitter images:** default 1200×630 image per locale (generate two static assets under `public/og/`, wire `openGraph.images` + `twitter:card: summary_large_image` in root metadata); article detail OG picks up `coverImageUrl` (`articles/[id]/page.tsx:107-115` currently omits it despite fetching it at line 54).

**Verify:** `npm test` green; live-check title/description/canonical per public route; Lighthouse SEO audit re-run (expect ≥83 baseline, meta-description audit is a known false positive — verify manually in DOM).

---

## Phase 2 — Sitemap + schema enrichment

Files: `src/app/sitemap.ts`, `src/components/SchemaOrg.tsx`, `src/lib/data.ts`, `src/app/articles/[id]/page.tsx`, `next.config.ts`.

1. **DB-driven sitemap** (`sitemap.ts` becomes async): query published articles (`prisma.article.findMany where isPublished`, slug + `updatedAt` — same select shape as `articles/page.tsx:59-73`), emit `/articles/{slug}` with real `lastModified`. Remove `/login` + `/register` (noindex) and `/appointments` (placeholder, `noindex` after Phase 1) from `PUBLIC_ROUTES`; keep `/` and `/articles` with honest `lastModified` from content, not `new Date()` for every URL (`sitemap.ts:47-52`). Wrap DB read in try/catch → static routes only on failure (same fail-open posture as the articles list, so a DB outage never breaks `sitemap.xml`).
2. **Schema enrichment** (`SchemaOrg.tsx`): add `geo` per branch from coordinates already in `src/lib/data.ts:11-16` (assign each of the 4 addresses its coordinates — currently `locations[]` has no address mapping; map id→address explicitly, don't guess), `openingHoursSpecification` (only real hours, owner-supplied), `departments`/`hasOfferCatalog` if services gain pages in Phase 3. **Verify RCOG/ASRM memberships (lines 74-83) with the clinic before keeping them.**
3. **Article JSON-LD** on `articles/[id]/page.tsx`: `Article`/`MedicalWebPage` with `author` → `#doctor` entity, `datePublished`/`dateModified`, `image` from `coverImageUrl`; visible byline ("كتبها/راجعها د. محمد الدمياطي") + updated date in the page body (currently date-only). No `Review`/`aggregateRating` unless tied to a real review source.
4. **Security/cache headers** in `next.config.ts` (`headers()`): HSTS (already present via Vercel — set explicitly for portability), `X-Content-Type-Options`, `Referrer-Policy`; leave image `remotePatterns` as-is (both new hosts allowed since `0a447b2`).

**Verify:** `npm test` green; `sitemap.xml` live-contains only indexable canonical URLs; Google Rich Results test passes on homepage + one article; schema validates.

---

## Phase 3 — Content surfaces: services, branches, privacy

New routes; follow existing patterns (async server components, SSR content, `generateMetadata`, canonical per page). Content authoring is owner/clinic-supplied — engineering provides shells + schema, clinic provides medical copy.

1. **Service landing pages** (`src/app/services/{ivf,icsi,painless-delivery,hysteroscopy,laparoscopy,pregnancy-followup}/page.tsx` — start with IVF pillar only, expand on evidence): unique title/description/canonical/OG image; sections answering intent (what it is, who it's for, process steps, branch availability, FAQ); `MedicalTherapy`/`Service` + `FAQPage` + `BreadcrumbList` JSON-LD; WhatsApp/phone CTA (`CLINIC.whatsappLink`, `data.ts:10`).
2. **Branch pages** (`src/app/branches/{fifth-settlement,mohandessin,nasr-city,madinaty}/page.tsx`): per-branch NAP matching schema exactly, map embed (reuse `mapArEmbed`/`mapEnEmbed` pattern), hours, services at that branch, photos. Only publish with real per-branch content — no doorway variants.
3. **Internal linking:** homepage Services chips become links to service pages (`Services.tsx:73-85` currently non-link `<div>`s); add latest-articles section to `src/app/page.tsx` (server component reading latest published, like the articles list); article footer links to parent service + siblings; footer gains services/branches links (descriptive anchors, no stuffing).
4. **Privacy + terms** (`src/app/privacy/page.tsx`, `src/app/terms/page.tsx`): Arabic-first, describes data collected (accounts, medical-file access logs, payment proofs), Supabase storage, patient rights, contact. Link from footer. Both `index, follow` (trust pages should be indexable), unique metadata.
5. **`/appointments` decision point:** when booking is real, replace the placeholder branch with a proper landing page (unique metadata, remove the Phase-1 `noindex` layout, re-add to sitemap with real `lastModified`). Until then it stays noindex — do not split the difference.

**Verify:** `npm test` green; each new page: unique title/description/H1/canonical/OG, valid JSON-LD, reachable ≤2 clicks from homepage; internal-link crawl from `/` reaches every new page; no orphan routes.

---

## Phase 4 — Performance + localization polish

1. **Images:** convert `public/images/contact-us.png` (1.5 MB) to WebP; add `sizes` to `fill` images (articles list/detail); lazy-load markdown body images (`ArticleBody.tsx:78` raw `<img>` — add `loading="lazy"` + dimensions); audit remaining `public/images/**` (next largest JPGs ~220–240 KB are acceptable sources for `next/image`).
2. **Fonts/pixel:** trim Tajawal weights in `layout.tsx:19-24` to those actually used; defer Facebook Pixel (`layout.tsx:106-115`) if LCP/INP field data says so — measure in GSC first, don't guess.
3. **Localized metadata:** root `metadata` is static Arabic while the page can serve `lang="en"` (live-verified). Convert root layout to `generateMetadata` resolving locale the same way it resolves `lang`/`dir` for the document, so title/description/OG match the served language. Accept Arabic-primary explicitly if English metadata duplicates Arabic content.
4. **Hreflang:** extend article-detail pattern (`languages` at `articles/[id]/page.tsx:99-106`) to homepage/services once English variants exist; long-term option remains path-based `/en` locales (separate project, not this plan).
5. **Video:** captions track for `doctor_word.mp4` + `VideoObject` schema on the homepage video section (opportunity only; click-to-play, not a load problem).

**Verify:** PageSpeed Insights + GSC Core Web Vitals on the real domain (lab Lighthouse has no performance category here); CWV targets LCP < 2.5s / CLS < 0.1 / INP < 200ms; `npm test` green.

---

## Phase 5 — Measurement loop (recurring)

1. **Monthly:** re-run audit → update `.seoagent/audit/latest.md` checkboxes (flip `[x]` with dates), refresh `.seoagent/roadmap.md`, append `.seoagent/changelog.md`.
2. **In GSC:** coverage drift, queries per pillar (IVF cluster first), CTR by page; feed winners into Phase 3 long-tail articles via the existing `/articles` system (author byline + Article schema from Phase 2 mandatory for new posts).
3. **Local (off-code):** Google Business Profiles for the 4 branches with NAP identical to schema/footer; review generation process (real patients only, no fabricated ratings); photos + hours kept current.
4. **Re-audit triggers:** domain cutover, booking launch, new service/branch pages, or any GSC coverage regression.

---

## Sequencing & dependencies

| Phase | Depends on | Owner effort | Code effort |
|---|---|---|---|
| 0 Domain + GSC | — (buy domain) | ~1h + DNS propagation | none (env only) |
| 1 Metadata foundation | 0 paid (can prepare anytime; deploy after 0) | review copy | small |
| 2 Sitemap + schema | 0 live | verify memberships/hours | small–medium |
| 3 Content surfaces | 2 (schema patterns), clinic copy | **high** (medical content) | medium |
| 4 Performance + i18n polish | 0 live (field data) | low | small–medium |
| 5 Measurement loop | 0 (GSC) | monthly | none |

## Risks / unverified assumptions

- Domain availability/price for `eldomiaty.clinic` is unknown until purchase attempt.
- No GSC data exists yet: index coverage, rankings, CWV field values, and already-indexed private URLs are all unverified — Phase 0 closes this gap.
- Credential/membership/stat claims (RCOG/ASRM, "20,000+ cases", "100% satisfaction", testimonial provenance) must be verified with the clinic before any enrichment amplifies them.
- Published-article inventory in the production DB is unknown from the repo; sitemap generation (Phase 2.1) must tolerate zero articles.
- Branch→coordinate mapping in schema enrichment requires clinic-confirmed addresses/hours; coordinates in `data.ts:11-16` are unlabeled.

## Definition of done (whole plan)

- `https://eldomiaty.clinic` live, GSC verified, sitemap submitted with zero private/noindex URLs
- Every public route: unique title (50–60 chars), unique description (140–160), self-canonical, OG image, one H1
- Articles: byline + `Article` JSON-LD; services/branches reachable and schema-valid
- CWV in GSC within targets; monthly audit loop running from `.seoagent/`

## Immediate next action

Phase 0 step 1 (buy the domain) is owner-only and blocks nothing in code preparation — say the word and I'll implement Phase 1 + Phase 2 as ready-to-push commits so the cutover is a single deploy.
