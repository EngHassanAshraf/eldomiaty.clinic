/**
 * @vitest-environment jsdom
 *
 * Smoke test proving the jsdom environment can render a component and observe
 * an effect. Every effect-based component test in this repo depends on this
 * being possible, so it is asserted explicitly rather than assumed.
 */
import { describe, expect, it } from 'vitest';
import { createElement, useEffect, useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';

function EffectProbe() {
  const [value, setValue] = useState<string | null>(null);

  useEffect(() => {
    setValue('effect-ran');
  }, []);

  return createElement('span', null, value ?? 'pending');
}

describe('jsdom environment', () => {
  it('renders a component and runs its effect', async () => {
    render(createElement(EffectProbe));

    await waitFor(() => {
      expect(screen.getByText('effect-ran')).toBeTruthy();
    });
  });

  it('provides a DOM', () => {
    expect(typeof document).toBe('object');
    expect(document.createElement('div')).toBeTruthy();
  });
});
