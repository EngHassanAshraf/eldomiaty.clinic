import Link from 'next/link';
import { UI, type Locale } from '@/lib/i18n';
import { localizedPublicPath } from '@/lib/locale';

/**
 * Visible breadcrumb trail for the static content pages, mirroring the
 * article detail chrome. `items` are the ancestor links (already
 * localized hrefs); `current` is the page itself, rendered as plain
 * text — exactly what the JSON-LD BreadcrumbList describes.
 */
export default function PageBreadcrumb({
  locale,
  items,
  current,
}: {
  locale: Locale;
  items: Array<{ name: string; href: string }>;
  current: string;
}) {
  const t = UI[locale];
  return (
    <nav aria-label={t.breadcrumb} className="mb-6 text-sm text-[#8a6a6a]">
      <Link href={localizedPublicPath('/', locale)} className="hover:text-[#C2185B]">
        {t.home}
      </Link>
      {items.map(item => (
        <span key={item.href}>
          <span className="mx-2">/</span>
          <Link href={item.href} className="hover:text-[#C2185B]">
            {item.name}
          </Link>
        </span>
      ))}
      <span className="mx-2">/</span>
      <span className="text-[#4a3232]">{current}</span>
    </nav>
  );
}
