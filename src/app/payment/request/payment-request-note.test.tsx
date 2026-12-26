// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const { mockListActive, mockSubmit } = vi.hoisted(() => ({
  mockListActive: vi.fn(),
  mockSubmit: vi.fn(),
}));

vi.mock('@/lib/api/payment-methods', () => ({
  paymentMethodsApi: { listActive: mockListActive },
}));
vi.mock('@/lib/api/payment-requests', () => ({
  paymentRequestsApi: { submit: mockSubmit },
}));
vi.mock('@/contexts/auth-context', () => ({
  useAuth: () => ({ accessToken: 'tok', isLoading: false, user: { id: 'u1' } }),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

import PaymentRequestPage from './page';
import { LocaleProvider } from '@/lib/LocaleContext';
import { UI } from '@/lib/i18n';

beforeEach(() => {
  mockListActive.mockReset();
  mockSubmit.mockReset();
  mockListActive.mockResolvedValue([
    { method: 'INSTAPAY', displayName: 'InstaPay', accountName: 'Clinic', accountNumber: '0100', isActive: true },
  ]);
  mockSubmit.mockResolvedValue({ id: 'req-1', status: 'PENDING' });
});

describe('payment request user note', () => {
  it('shows the optional note field and sends it trimmed', async () => {
    render(
      <LocaleProvider initialLocale="en">
        <PaymentRequestPage />
      </LocaleProvider>,
    );

    const field = await screen.findByLabelText(UI.en.userNoteOptional);
    fireEvent.change(field, { target: { value: '  transfer ref 42  ' } });

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['x'], 'shot.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    fireEvent.submit(field.closest('form')!);

    // submit is async; wait for the API call
    const { waitFor } = await import('@testing-library/react');
    await waitFor(() => expect(mockSubmit).toHaveBeenCalledTimes(1));
    const fd = mockSubmit.mock.calls[0][0] as FormData;
    expect(fd.get('userNote')).toBe('transfer ref 42');
    expect(fd.get('method')).toBe('INSTAPAY');
  });

  it('omits the note entirely when left blank', async () => {
    render(
      <LocaleProvider initialLocale="ar">
        <PaymentRequestPage />
      </LocaleProvider>,
    );

    const field = await screen.findByLabelText(UI.ar.userNoteOptional);
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [new File(['x'], 's.png', { type: 'image/png' })] } });
    fireEvent.submit(field.closest('form')!);

    const { waitFor } = await import('@testing-library/react');
    await waitFor(() => expect(mockSubmit).toHaveBeenCalledTimes(1));
    const fd = mockSubmit.mock.calls[0][0] as FormData;
    expect(fd.get('userNote')).toBeNull();
  });
});
