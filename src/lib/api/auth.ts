import { apiFetch } from './client';
import type { User } from './types';

export type AuthUserResponse = {
  userId: string;
  name: string;
  phone: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  role: 'ADMIN' | 'USER';
  isPaid: boolean;
  isActive: boolean;
};

export const authApi = {

  login: (email: string, password: string) =>
    apiFetch<AuthUserResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuth: true,
    }),

  /**
   * Registers an account.
   *
   * The endpoint answers `202 { status: 'accepted' }` — **with no auth
   * cookies** — for both a new and an already-registered address, so the
   * response carries no information about whether the address exists.
   */
  register: (
    name: string,
    email: string,
    phone: string,
    password: string,
    confirmPassword: string,
    locale?: string
  ) =>
    apiFetch<{ status: 'accepted' }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, phone, password, confirmPassword, locale }),
      skipAuth: true,
    }),

  refresh: () =>
    apiFetch<{ ok: true }>('/auth/refresh', { method: 'POST', skipAuth: true }),

  logout: () =>
    apiFetch<{ ok: true }>('/auth/logout', { method: 'POST' }),

  updateMe: (data: { name: string; email: string; phone: string }) =>
    apiFetch<User>('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
};
