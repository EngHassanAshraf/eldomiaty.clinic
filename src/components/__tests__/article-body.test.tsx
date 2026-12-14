/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import ArticleBody from '@/components/ArticleBody';

describe('ArticleBody', () => {
  it('renders a script tag as visible text, not as an element', () => {
    const { container } = render(
      <ArticleBody body={'<script>alert(1)</script>'} />
    );

    // The XSS control is the ABSENCE of `rehype-raw`. With it absent, the
    // raw HTML is rendered as text.
    expect(container.querySelector('script')).toBeNull();
    expect(container.innerHTML).toContain('&lt;script&gt;');
  });

  it('does not execute an injected event handler', () => {
    const { container } = render(
      <ArticleBody body={'<img src=x onerror="alert(1)">'} />
    );

    // The raw HTML is rendered as **text**, so the string "onerror=" appears
    // in the escaped text. What must not happen is an *element* carrying an
    // event-handler attribute — that is what would execute.
    for (const element of Array.from(container.querySelectorAll('*'))) {
      for (const attribute of Array.from(element.attributes)) {
        expect(attribute.name.toLowerCase().startsWith('on')).toBe(false);
      }
    }
  });

  it('renders headings', () => {
    const { container } = render(<ArticleBody body={'# عنوان المقال'} />);

    expect(container.querySelector('h1')).not.toBeNull();
    expect(container.textContent).toContain('عنوان المقال');
  });

  it('renders lists', () => {
    const { container } = render(
      <ArticleBody body={'- عنصر أول\n- عنصر ثانٍ'} />
    );

    expect(container.querySelector('ul')).not.toBeNull();
    expect(container.querySelectorAll('li').length).toBe(2);
  });

  it('renders a link with rel="noopener noreferrer"', () => {
    const { container } = render(
      <ArticleBody body={'[رابط](https://example.com)'} />
    );

    const link = container.querySelector('a');
    expect(link).not.toBeNull();
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('renders a GFM table', () => {
    const { container } = render(
      <ArticleBody body={'| a | b |\n|---|---|\n| 1 | 2 |'} />
    );

    expect(container.querySelector('table')).not.toBeNull();
  });

  it('renders nothing for an empty body', () => {
    const { container } = render(<ArticleBody body="   " />);

    expect(container.innerHTML).toBe('');
  });

  it('renders the body text', () => {
    render(<ArticleBody body="محتوى المقال" />);

    expect(screen.getByText(/محتوى المقال/)).toBeTruthy();
  });
});
