'use client';
import { Suspense } from 'react';
import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import toast from 'react-hot-toast';
import { ApiError } from '@/lib/api/types';
import Link from 'next/link';
import { useLocale } from '@/lib/LocaleContext';
import { UI } from '@/lib/i18n';

function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  
  const { locale } = useLocale();
  const t = UI[locale];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      const redirect = searchParams.get('redirect') || '/';
      router.push(redirect);
    } catch (err) {
      // A wrong password, an unknown address and a disabled account all
      // produce the identical 401 "Invalid credentials". The client must not
      // try to distinguish them.
      if (err instanceof ApiError && err.statusCode === 429) {
        toast.error(t.tooManyAttempts);
      } else if (err instanceof ApiError && err.statusCode === 401) {
        toast.error(t.invalidCredentials);
      } else {
        const msg = err instanceof ApiError ? err.message : t.genericError;
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-hero-premium flex items-center justify-center px-4 py-25 md:pb-0">
      <div className="w-full max-w-md">
        <div className="card-base glass p-8 space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-black text-[#2d1a1a]">{t.loginTitle}</h1>
            <p className="text-sm text-[#8a6a6a] mt-1">{t.loginMsg}</p>
          </div>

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
                className="w-full px-4 py-3 rounded-xl border border-[#fad4db]/60 bg-white/80 text-[#2d1a1a] text-sm focus:outline-none focus:border-[#e8294a]/50 focus:ring-2 focus:ring-[#e8294a]/10 transition-all disabled:opacity-60"
                placeholder={t.emailPlaceholder}
                dir="ltr"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#6b4c4c] mb-1.5">
                {t.password}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
                minLength={8}
                className="w-full px-4 py-3 rounded-xl border border-[#fad4db]/60 bg-white/80 text-[#2d1a1a] text-sm focus:outline-none focus:border-[#e8294a]/50 focus:ring-2 focus:ring-[#e8294a]/10 transition-all disabled:opacity-60"
                placeholder={t.passwordPlaceholder}
                dir="ltr"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-secondary w-full py-3 text-base disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? t.loginLoading : t.loginButton}
            </button>
          </form>

          <p className="text-center text-sm text-[#8a6a6a]">
            <Link href="/forgot-password" className="text-[#e8294a] font-semibold hover:underline">
              {t.forgotPasswordLink}
            </Link>
          </p>

          <p className="text-center text-sm text-[#8a6a6a]">
            {t.dontHaveAcc}{'  '}
            <Link href="/register" className="text-[#e8294a] font-semibold hover:underline">
              {t.registerButton}
            </Link>
          </p>

        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
