import type { Locale } from '@/lib/i18n';

/**
 * Notification templates.
 *
 * **Constraints on this module — read before changing it.**
 *
 * The templates are called at **enqueue** time, not at send time, and the
 * rendered output is frozen into the outbox row. That is what makes every
 * retry present an identical payload to the provider, which is the property
 * the provider's idempotency guarantee depends on. A template that re-read
 * live state would silently break that guarantee: the provider would answer
 * 409 (same key, different payload) and the mail would be lost.
 *
 * Therefore every template here must be:
 *
 * - **Pure** — no database reads, no network calls.
 * - **Total** — it must not throw for any input. A template that throws fails
 *   the enqueue, and therefore aborts the business transaction.
 * - **Deterministic** — the same inputs must produce byte-identical output.
 *   No `Date.now()`, no random values, no locale-dependent formatting.
 *
 * Every interpolated value is escaped. Patient names and admin notes are
 * user-controlled, and an unescaped interpolation is an HTML-injection vector
 * in the email.
 */

export interface RenderedMessage {
  subject: string;
  html: string;
  text: string;
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Escapes a value for interpolation into HTML.
 */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

const BRAND = {
  primary: '#E91E63',
  secondary: '#3A8DDE',
  ink: '#2d1a1a',
  muted: '#6b7280',
  border: '#F06292',
  page: '#fff5f6',
  card: '#ffffff',
} as const;

const FONT = "'Segoe UI',Tahoma,Arial,sans-serif";

/** Bulletproof button: a table cell, so it renders in Outlook too. */
function button(href: string, label: string): string {
  return (
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0">` +
    `<tr><td align="center" bgcolor="${BRAND.secondary}" style="background:${BRAND.secondary};border-radius:12px">` +
    `<a href="${escapeHtml(href)}" style="display:inline-block;padding:14px 32px;font-family:${FONT};` +
    `font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px">` +
    `${escapeHtml(label)}</a></td></tr></table>`
  );
}

/** Plain-URL fallback under the button, for clients that block buttons. */
function linkFallback(href: string, caption: string): string {
  return (
    `<p style="margin:0 0 4px;font-size:13px;color:${BRAND.muted}">${escapeHtml(caption)}</p>` +
    `<p dir="ltr" style="margin:0 0 16px;font-size:12px;color:${BRAND.secondary};word-break:break-all;text-align:left">` +
    `${escapeHtml(href)}</p>`
  );
}

const COPY = {
  ar: {
    verifyButton: 'تأكيد بريدي الإلكتروني',
    resetButton: 'إعادة تعيين كلمة المرور',
    linkCaption: 'أو انسخ الرابط التالي إلى المتصفح:',

    paymentApprovedSubject: 'تم قبول طلب الدفع',
    paymentApprovedBody: (name: string) =>
      `مرحباً ${name}،\n\nتم قبول طلب الدفع الخاص بك، وأصبحت الملفات الطبية متاحة في حسابك.\n\nشكراً لثقتك.`,
    paymentApprovedHtml: (name: string) =>
      `<p>مرحباً ${escapeHtml(name)}،</p><p>تم قبول طلب الدفع الخاص بك، وأصبحت الملفات الطبية متاحة في حسابك.</p><p>شكراً لثقتك.</p>`,

    paymentRejectedSubject: 'تم رفض طلب الدفع',
    paymentRejectedBody: (name: string, reason: string) =>
      `مرحباً ${name}،\n\nتم رفض طلب الدفع الخاص بك. السبب: ${reason}\n\nإذا كان السبب خطأً، يرجى التواصل مع العيادة.`,
    paymentRejectedHtml: (name: string, reason: string) =>
      `<p>مرحباً ${escapeHtml(name)}،</p><p>تم رفض طلب الدفع الخاص بك. السبب: ${escapeHtml(reason)}</p><p>إذا كان السبب خطأً، يرجى التواصل مع العيادة.</p>`,

    emailVerificationSubject: 'تأكيد بريدك الإلكتروني',
    emailVerificationBody: (name: string, link: string) =>
      `مرحباً ${name}،\n\nشكراً لتسجيلك. يرجى الضغط على الرابط التالي لتأكيد بريدك الإلكتروني:\n${link}\n\n الرابط صالح لمدة 30 دقيقة.`,
    emailVerificationHtml: (name: string, link: string) =>
      `<p>مرحباً ${escapeHtml(name)}،</p><p>شكراً لتسجيلك. اضغط على الزر أدناه لتأكيد بريدك الإلكتروني:</p>` +
      `${button(link, COPY.ar.verifyButton)}${linkFallback(link, COPY.ar.linkCaption)}` +
      `<p style="color:${BRAND.muted};font-size:13px">الرابط صالح لمدة 30 دقيقة.</p>`,

    passwordResetSubject: 'إعادة تعيين كلمة المرور',
    passwordResetBody: (name: string, link: string) =>
      `مرحباً ${name}،\n\nوصلنا طلب لإعادة تعيين كلمة المرور. اضغط على الرابط التالي لاختيار كلمة مرور جديدة:\n${link}\n\nإذا لم تطلب ذلك، تجاهل هذه الرسالة وستبقى كلمة المرور كما هي.\nالرابط صالح لمدة 30 دقيقة.`,
    passwordResetHtml: (name: string, link: string) =>
      `<p>مرحباً ${escapeHtml(name)}،</p><p>وصلنا طلب لإعادة تعيين كلمة المرور. اضغط على الزر أدناه لاختيار كلمة مرور جديدة:</p>` +
      `${button(link, COPY.ar.resetButton)}${linkFallback(link, COPY.ar.linkCaption)}` +
      `<p style="color:${BRAND.muted};font-size:13px">إذا لم تطلب ذلك، تجاهل هذه الرسالة وستبقى كلمة المرور كما هي. الرابط صالح لمدة 30 دقيقة.</p>`,

    footer: 'عيادة د. محمد الدمياطي',
  },
  en: {
    verifyButton: 'Confirm my email',
    resetButton: 'Reset my password',
    linkCaption: 'Or copy this link into your browser:',
    paymentApprovedSubject: 'Your payment request was approved',
    paymentApprovedBody: (name: string) =>
      `Hello ${name},\n\nYour payment request has been approved, and your medical files are now available in your account.\n\nThank you for your trust.`,
    paymentApprovedHtml: (name: string) =>
      `<p>Hello ${escapeHtml(name)},</p><p>Your payment request has been approved, and your medical files are now available in your account.</p><p>Thank you for your trust.</p>`,

    paymentRejectedSubject: 'Your payment request was rejected',
    paymentRejectedBody: (name: string, reason: string) =>
      `Hello ${name},\n\nYour payment request was rejected. Reason: ${reason}\n\nIf this was a mistake, please contact the clinic.`,
    paymentRejectedHtml: (name: string, reason: string) =>
      `<p>Hello ${escapeHtml(name)},</p><p>Your payment request was rejected. Reason: ${escapeHtml(reason)}</p><p>If this was a mistake, please contact the clinic.</p>`,

    emailVerificationSubject: 'Confirm your email address',
    emailVerificationBody: (name: string, link: string) =>
      `Hello ${name},\n\nThank you for registering. Please open the link below to confirm your email address:\n${link}\n\nThe link is valid for 30 minutes.`,
    emailVerificationHtml: (name: string, link: string) =>
      `<p>Hello ${escapeHtml(name)},</p><p>Thank you for registering. Click the button below to confirm your email address:</p>` +
      `${button(link, COPY.en.verifyButton)}${linkFallback(link, COPY.en.linkCaption)}` +
      `<p style="color:${BRAND.muted};font-size:13px">The link is valid for 30 minutes.</p>`,

    passwordResetSubject: 'Reset your password',
    passwordResetBody: (name: string, link: string) =>
      `Hello ${name},\n\nWe received a request to reset your password. Open the link below to choose a new one:\n${link}\n\nIf you did not request this, ignore this message and your password will stay as it is.\nThe link is valid for 30 minutes.`,

    passwordResetHtml: (name: string, link: string) =>
      `<p>Hello ${escapeHtml(name)},</p><p>We received a request to reset your password. Click the button below to choose a new one:</p>` +
      `${button(link, COPY.en.resetButton)}${linkFallback(link, COPY.en.linkCaption)}` +
      `<p style="color:${BRAND.muted};font-size:13px">If you did not request this, ignore this message and your password will stay as it is. The link is valid for 30 minutes.</p>`,

    footer: 'Dr. Mohamed El Domiaty Clinic',
  },
} as const;

function copyFor(locale: string) {
  return locale === 'en' ? COPY.en : COPY.ar;
}

function wrap(locale: string, title: string, bodyHtml: string): string {
  const c = copyFor(locale);
  const rtl = locale !== 'en';
  const dir = rtl ? 'rtl' : 'ltr';
  const align = rtl ? 'right' : 'left';
  return [
    '<!doctype html>',
    `<html lang="${rtl ? 'ar' : 'en'}" dir="${dir}">`,
    '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>',
    `<body style="margin:0;padding:0;background:${BRAND.page}">`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${BRAND.page}" style="background:${BRAND.page}">`,
    '<tr><td align="center" style="padding:32px 16px">',
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background:${BRAND.card};border:1px solid ${BRAND.border};border-radius:16px">`,
    // accent bar
    `<tr><td style="height:6px;background:${BRAND.primary};border-radius:16px 16px 0 0;font-size:0;line-height:0">&nbsp;</td></tr>`,
    `<tr><td dir="${dir}" style="padding:32px;font-family:${FONT};font-size:15px;line-height:1.7;color:${BRAND.ink};text-align:${align}">`,
    `<h1 style="margin:0 0 20px;font-size:22px;font-weight:800;color:${BRAND.ink}">${escapeHtml(title)}</h1>`,
    bodyHtml,
    '</td></tr>',
    `<tr><td dir="${dir}" style="padding:16px 32px;border-top:1px solid ${BRAND.border};font-family:${FONT};font-size:13px;color:${BRAND.muted};text-align:${align}">`,
    escapeHtml(c.footer),
    '</td></tr>',
    '</table>',
    '</td></tr>',
    '</table>',
    '</body>',
    '</html>',
  ].join('');
}

// ─────────────────────────────────────────────────────────────────────────────
// Event templates
// ─────────────────────────────────────────────────────────────────────────────

export function paymentApproved(params: {
  locale: string;
  patientName: string;
}): RenderedMessage {
  const c = copyFor(params.locale);
  return {
    subject: c.paymentApprovedSubject,
    html: wrap(params.locale, c.paymentApprovedSubject, c.paymentApprovedHtml(params.patientName)),
    text: `${c.paymentApprovedBody(params.patientName)}\n\n${c.footer}`,
  };
}

export function paymentRejected(params: {
  locale: string;
  patientName: string;
  reason: string;
}): RenderedMessage {
  const c = copyFor(params.locale);
  return {
    subject: c.paymentRejectedSubject,
    html: wrap(params.locale, c.paymentRejectedSubject, c.paymentRejectedHtml(params.patientName, params.reason)),
    text: `${c.paymentRejectedBody(params.patientName, params.reason)}\n\n${c.footer}`,
  };
}

/**
 * The one-time-link templates take the **raw** token as an argument and are
 * only ever called with a decrypted payload.
 */
export function emailVerification(params: {
  locale: string;
  patientName: string;
  rawToken: string;
  appUrl: string;
}): RenderedMessage {
  const c = copyFor(params.locale);
  const link = buildOneTimeLink(params.appUrl, 'verify-email', params.rawToken);
  return {
    subject: c.emailVerificationSubject,
    html: wrap(params.locale, c.emailVerificationSubject, c.emailVerificationHtml(params.patientName, link)),
    text: `${c.emailVerificationBody(params.patientName, link)}\n\n${c.footer}`,
  };
}

export function passwordReset(params: {
  locale: string;
  patientName: string;
  rawToken: string;
  appUrl: string;
}): RenderedMessage {
  const c = copyFor(params.locale);
  const link = buildOneTimeLink(params.appUrl, 'reset-password', params.rawToken);
  return {
    subject: c.passwordResetSubject,
    html: wrap(params.locale, c.passwordResetSubject, c.passwordResetHtml(params.patientName, link)),
    text: `${c.passwordResetBody(params.patientName, link)}\n\n${c.footer}`,
  };
}

/**
 * Builds a one-time link.
 *
 * The token is URL-encoded, and the path is a fixed internal route — never a
 * user-supplied URL, so a link cannot be used as an open redirect.
 */
export function buildOneTimeLink(appUrl: string, path: string, rawToken: string): string {
  const base = appUrl.replace(/\/+$/, '');
  return `${base}/${path}?token=${encodeURIComponent(rawToken)}`;
}

/**
 * The locale a notification should be sent in. The stored column is
 * authoritative; the fallback is Arabic, the clinic's primary language.
 */
export function resolveLocale(stored: string | null | undefined): Locale {
  return stored === 'en' ? 'en' : 'ar';
}
