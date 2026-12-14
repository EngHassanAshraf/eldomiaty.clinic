import { apiFetch } from './client';

export type SiteSettings = {
  registrationEnabled: boolean;
  maintenanceMode: { enabled: boolean; message?: string };
  clinicName: string;
  whatsappNumber: string;
};

export type SettingsUpdate = {
  registrationEnabled?: boolean;
  maintenanceMode?: boolean;
  clinicName?: string;
  whatsappNumber?: string;
};

export const settingsApi = {
  get: () => apiFetch<SiteSettings>('/settings'),
  update: (patch: SettingsUpdate) =>
    apiFetch<SiteSettings>('/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
};
