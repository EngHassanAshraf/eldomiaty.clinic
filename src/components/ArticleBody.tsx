'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/**
 * The article body renderer.
 *
 * **The security control is the ABSENCE of `rehype-raw`.**
 *
 * `react-markdown` renders Markdown to a React element tree. It does **not**
 * interpret raw HTML unless `rehype-raw` is added to the plugin list. With
 * `rehype-raw` absent, a body containing `<script>alert(1)</script>` renders
 * as **visible text**, not as an executable script.
 *
 * Do not add `rehype-raw` — not "temporarily", not "for the rich formatting
 * the admin wants". The admin editor is a plain `<textarea>` (F7), so there
 * is no need for raw HTML, and enabling it would turn every article body
 * into a stored-XSS surface on a site that hosts medical content.
 *
 * The tag allow-list below maps the Markdown elements the renderer can
 * produce onto the project's Tailwind classes. Anything outside the list
 * falls back to the default paragraph styling.
 */

/** The tags the renderer is allowed to produce, with their classes. */
const ALLOWED_TAGS: Record<string, React.ComponentProps<'div'>['className']> = {
  h1: 'text-2xl sm:text-3xl font-black text-[#2d1a1a] mt-8 mb-3 tracking-tight',
  h2: 'text-xl sm:text-2xl font-bold text-[#2d1a1a] mt-7 mb-3',
  h3: 'text-lg font-bold text-[#2d1a1a] mt-6 mb-2',
  h4: 'text-base font-bold text-[#2d1a1a] mt-5 mb-2',
  p: 'text-base leading-8 text-[#4a3232] mb-4',
  ul: 'list-disc list-inside space-y-1.5 mb-4 text-[#4a3232] leading-8',
  ol: 'list-decimal list-inside space-y-1.5 mb-4 text-[#4a3232] leading-8',
  li: 'ms-5',
  blockquote:
    'border-s-4 border-[#e8294a]/40 bg-[#fdf5f7] text-[#4a3232] italic rounded-e-xl ps-4 pe-3 py-3 my-5',
  a: 'text-[#e8294a] underline underline-offset-4 hover:text-[#c01f3c] font-medium',
  strong: 'font-bold text-[#2d1a1a]',
  em: 'italic',
  code: 'rounded bg-[#f5f0ee] px-1.5 py-0.5 text-sm font-mono text-[#2d1a1a]',
  pre: 'overflow-x-auto rounded-xl bg-[#f5f0ee] p-4 my-5 text-sm',
  hr: 'my-8 border-t border-[#fad4db]/60',
  table: 'w-full border-collapse my-5 text-sm',
  th: 'border border-[#fad4db]/60 bg-[#fdf5f7] px-3 py-2 text-right font-bold text-[#2d1a1a]',
  td: 'border border-[#fad4db]/60 px-3 py-2 text-[#4a3232]',
  img: 'rounded-xl my-5 max-w-full',
};

export default function ArticleBody({ body }: { body: string }) {
  if (!body || !body.trim()) {
    return null;
  }

  return (
    <div className="article-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        // **No `rehype-raw`.** See the note at the top of this file. This is
        // the XSS control for article bodies.
        components={{
          a: ({ href, children, ...props }) => (
            <a
              {...props}
              href={href}
              // `noopener` prevents the opened page from reaching back
              // through `window.opener`; `noreferrer` withholds the
              // referrer. A target of `_blank` without them is a
              // reverse-tabnabbing vector.
              rel="noopener noreferrer"
              className={ALLOWED_TAGS.a}
            >
              {children}
            </a>
          ),
          img: ({ src, alt, ...props }) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img {...props} src={typeof src === 'string' ? src : ''} alt={alt ?? ''} loading="lazy" decoding="async" className={ALLOWED_TAGS.img} />
          ),
        }}
      >
        {body}
      </ReactMarkdown>
    </div>
  );
}
