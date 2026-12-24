# SEO Audit — latest

Date: 2026-12-18 · Commit analyzed: `2eacac5` (pushed; includes `0a447b2` domain switch + `0943f6b` .seoagent workspace + GSC verification file) · Live host checked: `eldomiatyclinic.vercel.app` (HTTP 200) · Custom domain `eldomiaty.clinic`: still NXDOMAIN on 2026-12-18 (not yet purchased/connected, owner-confirmed 2026-12-17)
Supersedes the 2026-12-15 chat audit. Flip `[ ]` → `[x]` as items land.

## Critical

- [x] `critical` Canonical/OG/sitemap/robots/schema host switched in code from dead placeholder `www.eldomiaty-clinic.com` to apex `https://eldomiaty.clinic` (commit `0a447b2`, 7 files)
- [x] `critical` Push `0a447b2` to `origin/main` — pushed 2026-12-17 (`0740d2d..2eacac5`); live robots.txt/sitemap.xml/OG now reference `eldomiaty.clinic` (verified live 2026-12-17/18)
- [ ] `critical` Buy + connect `eldomiaty.clinic` in Vercel (apex primary, `www` → apex redirect); DNS still NXDOMAIN on 2026-12-18, owner confirmed not purchased yet. NOTE: the domain commit is already deployed on `eldomiatyclinic.vercel.app`, so live canonical/OG/sitemap URLs currently point at a host that does not resolve — connecting the domain is now the single highest-leverage step; until then the staging host should ideally be deprioritized (Search Console exclusion once GSC exists) rather than allowed to compete
- [ ] `critical` Set `NEXT_PUBLIC_APP_URL=https://eldomiaty.clinic` in Vercel Production env (email links are built from it)
- [ ] `critical` Verify live canonical host after deploy: homepage/article canonical, robots.txt sitemap line, sitemap.xml locs all on `eldomiaty.clinic`
- [ ] `critical` Search Console: HTML verification file is now live at `/google6774cd656a824db1.html` on the staging host (verified 200 on 2026-12-17) — create the GSC property now (URL-prefix property on `eldomiatyclinic.vercel.app` can verify immediately; switch/add domain property for `eldomiaty.clinic` after purchase), submit sitemap after cutover, check coverage; request removal of any indexed private URLs (`/dashboard`, `/profile`, `/files`, token routes)

## High

- [ ] `high` Add explicit `metadataBase` (apex domain) — currently absent; relative canonicals on auth routes resolve against the deployment host, splitting signals between `*.vercel.app` and the canonical domain
- [ ] `high` Self-referencing canonical on homepage `/` and `/articles` (article detail and auth layouts already have them; homepage verified `canonical: null` live)
- [ ] `high` Unique title/description per public page — `/`, `/articles`, paginated `/articles?page=N`, `/appointments` all inherit the homepage title (live-verified: `/appointments` title == homepage title)
- [ ] `high` Sitemap: generate published-article URLs from DB with real `updatedAt`; remove `/login` + `/register` (noindex) and `/appointments` (placeholder); stop emitting `lastModified: now` for every URL
- [ ] `high` `/appointments`: either `noindex` + remove from sitemap until booking launches, or build a real booking landing page with unique metadata + phone/WhatsApp CTA
- [ ] `high` OpenGraph/Twitter images: default 1200×630 per locale in root metadata; article OG must use `coverImageUrl` (currently fetched but unused in OG)

## Medium

- [ ] `medium` Homepage title/description rewrite: remove superlative "اشطر دكتور", description is 173 chars (>160 target), drop the ignored `keywords` meta entirely (`src/app/layout.tsx:27-31`)
- [ ] `medium` Localized metadata: title/description/OG are static Arabic even when the page is served `lang="en"` (live-verified in browser) — generate metadata per locale or accept Arabic-primary explicitly
- [ ] `medium` Hreflang beyond article detail: homepage has none despite cookie-based ar/en serving on one URL (long-term: path-based `/en` locales)
- [ ] `medium` Article E-E-A-T: author/medical-reviewer byline + updated date on article pages; `Article` JSON-LD with author referencing the existing `#doctor` entity (currently date-only, no Article schema)
- [ ] `medium` Schema enrichment: add `geo` (coordinates already in `src/lib/data.ts:11-16`), `openingHoursSpecification`; verify RCOG/ASRM membership claims before publishing
- [ ] `medium` Substantiate or soften Hero stats ("20,000+ cases", "100% satisfaction", `src/components/Hero.tsx:22-27`); confirm testimonials are real, consented quotes
- [ ] `medium` Internal linking: contextually link services → articles, add latest-articles section on homepage; service cards currently link nowhere (`src/components/Services.tsx:73-85`)
- [ ] `medium` Privacy policy + terms pages (none exist) linked from footer — required trust signal for a patient-data portal
- [ ] `medium` Performance pass once live on the real domain: add `sizes` to `fill` article images, convert 1.5 MB `contact-us.png`, trim Tajawal weights (6 loaded), lazy-load markdown body images (`src/components/ArticleBody.tsx:78`), consider deferring Facebook Pixel

## Low

- [ ] `low` `headers()` in `next.config.ts`: HSTS + standard security headers
- [ ] `low` Video: captions track + `VideoObject` schema opportunity (`doctor_word.mp4`, 25 MB, click-to-play — not an initial-load problem)
- [ ] `low` Lighthouse meta-description audit fails on homepage despite a valid description present in server HTML and DOM (verified) — treat as tool false positive, re-check after metadata rework

## Verified healthy (keep)

- `robots.txt` valid and correctly disallows `/api/`, private areas and token routes; sitemap reference present (host being fixed by the items above)
- Private/auth layouts emit `noindex` (3-layer protection with robots + middleware)
- Article list/detail are server-rendered and crawlable; article canonicals correct (host being fixed)
- One H1 per public page with logical H2 hierarchy; descriptive alts; hero image `priority` with dimensions
- `MedicalClinic` + `Physician` JSON-LD present on every page
- Live Lighthouse (eldomiatyclinic.vercel.app, 2026-12-17): SEO 83 (single failing audit = meta-description, see low item), Accessibility 96, Best Practices 100; performance category not measured by this tool
- Live status: `/`, `/articles`, `/appointments` all HTTP 200 on `eldomiatyclinic.vercel.app`

## Unverified

- Search Console index coverage, rankings, traffic (no access)
- Field Core Web Vitals (INP/LCP/CLS) — needs GSC/PageSpeed on the real domain
- Google Business Profile state for the 4 branches
- Exact wording/accuracy of credential, membership and outcome claims
- Published article inventory in the production DB
