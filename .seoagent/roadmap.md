# SEO Roadmap

## Phase 0 — Domain cutover (do first, in this order)
Status 2026-12-17: domain **not yet purchased** (owner-confirmed), no Search Console access yet. Sequence matters: the domain-switch commit (`0a447b2`) must not deploy before the domain resolves, or canonicals on the live `*.vercel.app` deployment point at a dead host.
1. Buy `eldomiaty.clinic` at any registrar; add to Vercel project Domains (apex primary, `www` → apex redirect); set DNS at registrar (A `76.76.21.21`, `www` CNAME `cname.vercel-dns.com` — confirm values in Vercel's dialog); wait for DNS + Vercel verification to go green.
2. Bundle the Phase-1 quick wins (`metadataBase`, self-canonicals) into one commit with/after `0a447b2`, then `git push origin main` (push is blocked from the agent environment by a TLS trust error — run it from a normal terminal).
3. Set Vercel env `NEXT_PUBLIC_APP_URL=https://eldomiaty.clinic`; confirm production secrets + `prisma migrate deploy` applied.
4. Verify on the live domain: canonical/OG host, robots.txt sitemap line, sitemap locs, `www` redirect, HTTPS.
5. Create Search Console from scratch (free, any personal Google account): domain property → DNS TXT verification → submit `https://eldomiaty.clinic/sitemap.xml` → coverage check → removal requests for any indexed private URLs. Until then, indexation/CWV field data is unavailable — rely on lab tools only.

## Phase 1 — Quick wins (code, days)
- `metadataBase` + self-canonicals (`/`, `/articles`, pagination)
- Unique titles/descriptions per public page; rewrite homepage title/description; drop `keywords` meta
- Sitemap from DB for articles (real `updatedAt`); drop `/login`, `/register`, placeholder `/appointments`
- `/appointments`: noindex until booking is real
- OG/Twitter images (default + article covers)
- Schema: `geo`, opening hours; Article JSON-LD + bylines

## Phase 2 — Content build-out (see strategy/clusters/ivf-and-obgyn.md)
- Service landing pages (IVF/ICSI pillar first), then branch pages, then long-tail articles funneling up
- Homepage latest-articles section + contextual service→article links
- Privacy policy + terms

## Phase 3 — Measure & iterate
- PageSpeed/GSC Core Web Vitals on the real domain; fix LCP/INP/CLS from field data
- Monthly: re-run audit into `.seoagent/audit/latest.md`, update this roadmap, append `changelog.md`
- Google Business Profiles per branch (NAP consistency with schema), reviews strategy (no fabricated ratings)
