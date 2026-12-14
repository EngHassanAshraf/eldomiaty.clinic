'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useLocale } from '@/lib/LocaleContext';
import { UI } from '@/lib/i18n';

type Status = 'idle' | 'loading' | 'success' | 'error';

function VerifyEmailForm() {
    const searchParams = useSearchParams();
    const token = searchParams.get('token');
    const [status, setStatus] = useState<Status>('idle');

    const { locale } = useLocale();
    const t = UI[locale];

    const confirm = async () => {
        setStatus('loading');
        try {
            const res = await fetch('/api/auth/verify-email', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token }),
            });
            setStatus(res.ok ? 'success' : 'error');
        } catch {
            setStatus('error');
        }
    };

    return (
        <div className="min-h-screen bg-hero-premium flex items-center justify-center px-4 py-25 md:pb-0">
            <div className="w-full max-w-md">
                <div className="card-base glass p-8 space-y-6 text-center">
                    <h1 className="text-2xl font-black text-[#2d1a1a]">{t.verifyEmailTitle}</h1>

                    {!token ? (
                        <p className="text-sm text-[#8a6a6a]">{t.verifyEmailInvalid}</p>
                    ) : status === 'success' ? (
                        <>
                            <p className="text-sm text-[#8a6a6a]">{t.verifyEmailSuccess}</p>
                            <Link href="/login" className="btn-secondary inline-block w-full py-3 text-base">
                                {t.loginButton}
                            </Link>
                        </>
                    ) : (
                        <>
                            <p className="text-sm text-[#8a6a6a]">{t.verifyEmailMsg}</p>
                            <button
                                onClick={confirm}
                                disabled={status === 'loading'}
                                className="btn-secondary w-full py-3 text-base disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                {status === 'loading' ? t.verifyEmailLoading : t.verifyEmailButton}
                            </button>
                            {status === 'error' && (
                                <p className="text-sm text-[#e8294a]">{t.verifyEmailError}</p>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function VerifyEmailPage() {
    return (
        <Suspense>
            <VerifyEmailForm />
        </Suspense>
    );
}