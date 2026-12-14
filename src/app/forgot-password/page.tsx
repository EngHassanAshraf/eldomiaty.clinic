'use client';
import { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { useLocale } from '@/lib/LocaleContext';
import { UI } from '@/lib/i18n';
import { apiFetch } from '@/lib/api/client';

/**
 * The forgot-password page.
 *
 * The success message is deliberately **the same for every address**. A page
 * that says "we sent a link to your email" for a registered address and
 * "we could not find that address" for an unregistered one is an
 * account-enumeration oracle, and this clinic stores real patients' email
 * addresses.
 */
export default function ForgotPasswordPage() {
  const { locale } = useLocale();
  const t = UI[locale];

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch<{ status: 'accepted' }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
        skipAuth: true,
      });
      setSent(true);
    } catch {
      toast.error(t.genericError);
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full px-4 py-3 rounded-xl border border-[#fad4db]/60 bg-white/80 text-[#2d1a1a] text-sm focus:outline-none focus:border-[#e8294a]/50 focus:ring-2 focus:ring-[#e8294a]/10 transition-all disabled:opacity-60';

  return (
    <div className="min-h-screen bg-hero-premium flex items-center justify-center px-4 py-25 md:pb-0">
      <div className="w-full max-w-md">
        <div className="card-base glass p-8 space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-black text-[#2d1a1a]">{t.forgotPasswordTitle}</h1>
            <p className="text-sm text-[#8a6a6a] mt-1">{t.forgotPasswordMsg}</p>
          </div>

          {sent ? (
            <div className="space-y-4 text-center" role="status">
              <p className="text-sm text-[#2d1a1a]">{t.forgotPasswordSent}</p>
              <Link
                href="/login"
                className="inline-block text-[#e8294a] font-semibold hover:underline"
              >
                {t.loginButton}
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-[#6b4c4c] mb-1.5">
                  {t.email}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={loading}
                  className={inputClass}
                  placeholder={t.emailPlaceholder}
                  dir="ltr"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-secondary w-full py-3 text-base disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? t.forgotPasswordSending : t.forgotPasswordButton}
              </button>
            </form>
          )}

          <p className="text-center text-sm text-[#8a6a6a]">
            <Link href="/login" className="text-[#e8294a] font-semibold hover:underline">
              {t.backToLogin}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
