# Project — Eldomiaty Clinic

- **Site type:** Local-business healthcare (OB/GYN + IVF clinic, Cairo, Egypt) with a member portal (medical files, paid-content gating)
- **Primary language:** Arabic (RTL-first); English secondary via cookie/`?lang=` locale
- **Live staging host:** https://eldomiatyclinic.vercel.app/ (HTTP 200 verified 2026-12-17)
- **Production domain:** `eldomiaty.clinic` (apex canonical; `www` to redirect to apex). **Not yet purchased** — owner confirmed 2026-12-17 ("لسا"). Still NXDOMAIN.
- **Search Console:** none — owner has no GSC access/property yet (confirmed 2026-12-17). To be created from scratch once the domain is live.
- **Abandoned placeholder domain:** `eldomiaty-clinic.com` (never resolved; do not use anywhere)
- **Code canonical host:** updated to `https://eldomiaty.clinic` in commit `0a447b2` — committed locally, **not yet pushed** (`main` ahead 1; push blocked by local TLS trust error)
- **Stack:** Next.js 15.5 App Router, React 19, Prisma/PostgreSQL (Supabase), Vercel hosting, daily Vercel Cron (Hobby plan)
- **Primary conversion goal:** Appointment intent → phone call / WhatsApp (Hero CTAs)
- **Key locations:** التجمع الخامس، المهندسين، مدينة نصر، مدينتى (see SchemaOrg addresses)
