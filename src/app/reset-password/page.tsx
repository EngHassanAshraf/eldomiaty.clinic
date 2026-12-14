'use client';
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { useLocale } from '@/lib/LocaleContext';
import { UI } from '@/lib/i18n';
import { apiFetch } from '@/lib/api/client';
import { getPasswordRequirements, validatePasswordMatch } from '@/lib/auth/validate-password';

/**
 * The reset-password page.
 *
 * The token arrives in the query string. It is sent to the API once, and it
 * is never written to storage, never logged and never included in an
 * analytics call.
 */
function ResetPasswordForm() {
  const { locale } = useLocale();
  const t = UI[locale];
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requirements = getPasswordRequirements(password, locale);
  const passwordValid = requirements.every((r) => r.met);
  const confirmError = confirmPassword
    ? validatePasswordMatch(password, confirmPassword, locale)
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const mismatch = validatePasswordMatch(password, confirmPassword, locale);
    setError(mismatch);
    if (mismatch || !passwordValid) return;

    setLoading(true);
    try {
      await apiFetch<{ status: 'reset' }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password, confirmPassword }),
        skipAuth: true,
      });
      setDone(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (message.includes('invalid-token')) {
        setError(t.resetPasswordInvalidToken);
      } else if (message.includes('weak-password')) {
        setError(t.resetPasswordWeak);
      } else {
        toast.error(t.genericError);
      }
    } finally {
      setLoading(false);
    }
  };

  const inputClass = (hasError: boolean) =>
    `w-full px-4 py-3 rounded-xl border bg-white/80 text-[#2d1a1a] text-sm focus:outline-none focus:ring-2 transition-all disabled:opacity-60 ${
      hasError
        ? 'border-red-400 focus:border-red-400 focus:ring-red-100'
        : 'border-[#fad4db]/60 focus:border-[#e8294a]/50 focus:ring-[#e8294a]/10'
    }`;

  if (!token) {
    return (
      <div className="space-y-4 text-center" role="alert">
        <p className="text-sm text-red-600">{t.resetPasswordInvalidToken}</p>
        <Link href="/forgot-password" className="text-[#e8294a] font-semibold hover:underline">
          {t.forgotPasswordLink}
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-4 text-center" role="status">
        <p className="text-sm text-[#2d1a1a]">{t.resetPasswordSuccess}</p>
        <Link href="/login" className="inline-block text-[#e8294a] font-semibold hover:underline">
          {t.loginButton}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-semibold text-[#6b4c4c] mb-1.5">
          {t.newPassword}
        </label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          disabled={loading}
          minLength={8}
          className={inputClass(!passwordValid)}
          placeholder={t.passwordPlaceholder}
          dir="ltr"
        />
        <ul className="mt-2 space-y-1" aria-label={t.passwordRequirements}>
          {requirements.map((req) => (
            <li
              key={req.label}
              className={`flex items-center gap-1.5 text-xs transition-colors duration-150 ${
                req.met ? 'text-emerald-600' : 'text-gray-400'
              }`}
            >
              <span
                className={`flex-shrink-0 w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-bold ${
                  req.met ? 'bg-emerald-100 text-emerald-600' : 'bg-gray-100 text-gray-400'
                }`}
                aria-hidden="true"
              >
                {req.met ? '✓' : '✗'}
              </span>
              {req.label}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <label className="block text-sm font-semibold text-[#6b4c4c] mb-1.5">
          {t.confirmPassword}
        </label>
        <input
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          disabled={loading}
          minLength={8}
          className={inputClass(!!confirmError)}
          placeholder={t.passwordPlaceholder}
          dir="ltr"
        />
        {confirmError && (
          <p className="mt-1.5 text-xs text-red-500" role="alert">
            {confirmError}
          </p>
        )}
      </div>

      {error && (
        <p className="text-xs text-red-500" role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading || !passwordValid || !!confirmError}
        className="btn-secondary w-full py-3 text-base disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {loading ? t.resetPasswordSaving : t.resetPasswordButton}
      </button>
    </form>
  );
}

export default function ResetPasswordPage() {
  const { locale } = useLocale();
  const t = UI[locale];

  return (
    <div className="min-h-screen bg-hero-premium flex items-center justify-center px-4 py-25 md:pb-0">
      <div className="w-full max-w-md">
        <div className="card-base glass p-8 space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-black text-[#2d1a1a]">{t.resetPasswordTitle}</h1>
            <p className="text-sm text-[#8a6a6a] mt-1">{t.resetPasswordMsg}</p>
          </div>

          <Suspense>
            <ResetPasswordForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
