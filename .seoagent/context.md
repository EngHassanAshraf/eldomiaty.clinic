# Context

## Business
- Private OB/GYN + IVF clinic of Dr. Mohamed Eldomiaty (د. محمد الدمياطي), Cairo.
- Services advertised in schema/UI: الحقن المجهرى (IVF/ICSI), أطفال الأنابيب, ولادة بدون ألم, منظار الرحم, منظار البطن, متابعة الحمل.
- Four branches: التجمع الخامس، المهندسين، مدينة نصر، مدينتى.
- Public site + authenticated member portal for medical PDFs and subscription payment requests.

## Audience & tone
- Arabic-speaking patients in Egypt primarily; direct, reassuring, plain-language medical tone.
- English version exists but is secondary; Arabic is the default locale.

## Trust / compliance constraints (YMYL health content)
- No unverifiable superlatives or outcome guarantees (e.g. avoid "اشطر دكتور", "100% رضا المرضى" unless substantiated).
- Credential/membership claims (e.g. RCOG/ASRM in `src/components/SchemaOrg.tsx`) must be verified before publishing.
- Medical articles need a named author/medical reviewer byline before being treated as publishable SEO assets.
- No fabricated reviews/ratings. Testimonials must be real, consented patient quotes.
- Patient areas (files, payments, dashboard) must never be indexable — privacy over SEO, always.

## Unverified assumptions
- Search volumes/difficulties for any keyword (no GSC/keyword-tool data available in this workspace yet).
- Google Business Profile state per branch (not auditable from the repo).
- Published article count/quality lives in the database, not the repo.
