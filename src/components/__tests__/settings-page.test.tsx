/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import SettingsPage from '../../app/settings/page';
import { useAuth } from '@/contexts/auth-context';
import { useLocale } from '@/lib/LocaleContext';
import { settingsApi } from '@/lib/api/settings';
import type { SiteSettings } from '@/lib/api/settings';
import toast from 'react-hot-toast';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock('@/contexts/auth-context', () => ({
  useAuth: vi.fn(),
}));

vi.mock('@/lib/LocaleContext', () => ({
  useLocale: vi.fn(),
}));

vi.mock('@/lib/api/settings', () => ({
  settingsApi: {
    get: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('react-hot-toast', () => {
  const toast = {
    success: vi.fn(),
    error: vi.fn(),
  };
  return { default: toast, toast };
});

const mockedUseAuth = vi.mocked(useAuth);
const mockedUseLocale = vi.mocked(useLocale);
const mockedSettingsApi = vi.mocked(settingsApi);
const mockedToast = vi.mocked(toast);

const SETTINGS: SiteSettings = {
  registrationEnabled: true,
  maintenanceMode: { enabled: false },
  clinicName: 'El Domiaty Clinic',
  whatsappNumber: '+201001234567',
};

function asAdmin() {
  mockedUseAuth.mockReturnValue({
    user: { role: 'ADMIN' },
    isAuthenticated: true,
    isLoading: false,
  } as never);
}

describe('SettingsPage', () => {
  beforeEach(() => {
    mockedUseLocale.mockReturnValue({ locale: 'en', setLocale: vi.fn() } as never);
    asAdmin();
    mockedSettingsApi.get.mockResolvedValue(SETTINGS);
    mockedSettingsApi.update.mockResolvedValue(SETTINGS);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders general and clinic settings for administrators', async () => {
    render(<SettingsPage />);

    await waitFor(() => {
      expect(screen.getByText('General')).toBeTruthy();
    });

    expect(screen.getByText('Site Settings')).toBeTruthy();
    expect(screen.getByText('Clinic')).toBeTruthy();
    expect(screen.getByText('Registration Enabled')).toBeTruthy();
    expect(screen.getByText('Clinic Name')).toBeTruthy();
  });

  it('hydrates the form from the persisted settings, not from the defaults', async () => {
    mockedSettingsApi.get.mockResolvedValue({
      ...SETTINGS,
      registrationEnabled: false,
      maintenanceMode: { enabled: true },
      clinicName: 'Clinic From Database',
    });

    render(<SettingsPage />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Clinic From Database')).toBeTruthy();
    });

    expect(screen.getByDisplayValue('+201001234567')).toBeTruthy();

    const registrationToggle = screen.getByRole('button', { name: /Registration Enabled/i });
    expect(registrationToggle.getAttribute('aria-pressed')).toBe('false');

    const maintenanceToggle = screen.getByRole('button', { name: /Maintenance Mode/i });
    expect(maintenanceToggle.getAttribute('aria-pressed')).toBe('true');
  });

  it('saves the edited values through the API and reports success', async () => {
    render(<SettingsPage />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('El Domiaty Clinic')).toBeTruthy();
    });

    const input = screen.getByDisplayValue('El Domiaty Clinic');
    fireEvent.change(input, { target: { value: 'Renamed Clinic' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(mockedSettingsApi.update).toHaveBeenCalledWith(
        expect.objectContaining({ clinicName: 'Renamed Clinic' })
      );
    });

    await waitFor(() => {
      expect(mockedToast.success).toHaveBeenCalled();
    });
  });

  it('surfaces a failure and keeps the form contents when the save is rejected', async () => {
    mockedSettingsApi.update.mockRejectedValue(new Error('boom'));

    render(<SettingsPage />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('El Domiaty Clinic')).toBeTruthy();
    });

    const input = screen.getByDisplayValue('El Domiaty Clinic');
    fireEvent.change(input, { target: { value: 'Renamed Clinic' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(mockedToast.error).toHaveBeenCalled();
    });

    expect(mockedToast.success).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue('Renamed Clinic')).toBeTruthy();
  });
});
