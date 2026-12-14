'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { MailWarning, X } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { useLocale } from '@/lib/LocaleContext';
import { UI } from '@/lib/i18n';
import { apiFetch } from '@/lib/api/client';

/**
 * The "confirm your email" banner.
 *
 * It appears for a signed-in user whose address is not yet verified, and it
 * offers to resend the link.
 *
 * The banner is a **prompt, not a gate**. An unverified address does not
 * block the user from using the site — blocking them would be a much larger
 * behaviour change than the release plan calls for, and it would lock out
 * patients who registered before the verification flow existed.
 *
 * The resend button is rate-limited server-side, so a click that is refused
 * produces a 429 and the user is told to wait.
 */
export default function VerificationBanner() {
  const { user } = useAuth();
  const { locale } = useLocale();
  const t = UI[locale];
  const [dismissed, setDismissed] = useState(false);
  const [sending, setSending] = useState(false);

  if (!user || user.emailVerified || dismissed) return null;

  const handleResend = async () => {
    setSending(true);
    try {
      await apiFetch<{ status: 'accepted' }>('/auth/resend-verification', {
        method: 'POST',
      });
      toast.success(t.verificationResend);
    } catch (err) {
      if (err instanceof Error && err.message.includes('429')) {
        toast.error(t.tooManyAttempts);
      } else {
        toast.error(t.genericError);
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="status"
      className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 mt-35 mb-0"
    >
      <div className="flex items-center gap-2">
        <MailWarning size={18} aria-hidden="true" />
        <span>{t.verificationBanner}</span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleResend}
          disabled={sending}
          className="font-semibold underline disabled:opacity-60"
        >
          {sending ? t.verificationSending : t.verificationResendButton}
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={t.verificationDismiss}
          className="rounded p-1 hover:bg-amber-100"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
