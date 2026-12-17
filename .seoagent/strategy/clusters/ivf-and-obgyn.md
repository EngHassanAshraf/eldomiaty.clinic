# Cluster: IVF / OB-GYN services & branches

Status: PROPOSED — no keyword-volume data available yet (needs Search Console / keyword tool input). Structure is based on services already advertised in schema/UI and the 4 branch cities in code. Do not publish thin doorway variants; every URL below needs real, branch/service-specific content.

## Pillar
- **`/services/ivf` (new) — الحقن المجهرى وأطفال الأنابيب** (type: landing/pillar)
  - Intent: commercial/informational Egypt-wide + Cairo. Sections: ما هو الحقن المجهرى، خطوات الحقن المجهرى، الفرق بين الحقن المجهرى وأطفال الأنابيب، نسبة النجاح والعوامل المؤثرة، التكلفة والعوامل (no invented prices), الأسئلة الشائعة, CTA واتساب/اتصال.
  - JSON-LD: MedicalTherapy/Service + FAQPage + BreadcrumbList.

## Sub-pillars (link up to the pillar)
- `/services/icsi` — الحقن المجهري ICSI (نوع محدد داخل الحقن المجهرى)
- `/services/painless-delivery` — الولادة بدون ألم
- `/services/hysteroscopy` — منظار الرحم
- `/services/laparoscopy` — منظار البطن
- `/services/pregnancy-followup` — متابعة الحمل
- `/#branches` remains the branch hub until branch pages exist.

## Long-tail articles (link up to sub-pillars; publish via existing /articles system)
- خطوات الحقن المجهرى بالتفصيل | نسبة نجاح الحقن المجهرى والعوامل المؤثرة | الفرق بين الحقن المجهرى والتلقيح الصناعى | متى تحتاجين منظار رحم؟ | تجربتي مع الولادة بدون ألم (only with a real, consented story)
- Each: direct-answer lead (AEO), author/medical-reviewer byline, Article + FAQ JSON-LD, links to its parent service page and 1–2 sibling articles.

## Local long-tail (programmatic candidates — only with genuine per-page content)
- `/branches/fifth-settlement`, `/branches/mohandessin`, `/branches/nasr-city`, `/branches/madinaty` (type: landing)
  - Per page: address, map, phone/WhatsApp, doctor hours, services available at that branch, photos. Feed the same NAP data into schema `geo`/opening hours.

## Internal-link graph (target)
- Homepage Services section → pillar + sub-pillars (replace non-link chips in `src/components/Services.tsx`)
- Homepage latest-articles block → `/articles`
- Article → parent service page + related articles (footer block)
- Branch pages ↔ pillar (services available there)
- Footer: services + branches + privacy/terms
