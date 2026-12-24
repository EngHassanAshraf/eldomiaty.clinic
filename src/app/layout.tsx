import type { Metadata } from "next";
import { Tajawal } from "next/font/google";
import "./globals.css";
import SchemaOrg from "@/components/SchemaOrg";
import { LocaleProvider } from "@/lib/LocaleContext";
import LocaleWrapper from "@/components/LocaleWrapper";
import { AuthProvider } from "@/contexts/auth-context";
import { getServerUser } from "@/lib/auth/server-session";
import { cookies, headers } from "next/headers";
import { Toaster } from "react-hot-toast";
import Navbar from "@/components/Navbar";
import VerificationBanner from "@/components/VerificationBanner";
import { resolveRequestLocale, LOCALE_REQUEST_HEADER } from '@/lib/locale-server';
import { parseLocale } from '@/lib/locale';
import { ClinicProvider } from '@/lib/ClinicContext';
import { getSystemSettingCached, parseMaintenanceMode } from '@/lib/settings/system-settings';
import { resolveMaintenance } from '@/lib/settings/maintenance';
import MaintenancePage from '@/app/maintenance/page';

const tajawal = Tajawal({
  subsets: ['arabic', 'latin'],
  weight: ['300', '400', '500', '700', '800', '900'],
  display: 'swap',
  variable: '--font-tajawal',
});

export const metadata: Metadata = {
  title: "دكتور محمد الدمياطى - اشطر دكتور نساء وتوليد وحقن مجهرى",
  description:
    "عيادة دكتور محمد الدمياطى - استشارى أمراض النساء والتوليد والحقن المجهرى والمناظير بطب القصر العينى جامعة القاهرة. حجز مواعيد في التجمع الخامس، المهندسين، مدينة نصر، مدينتى.",
  keywords:
    "دكتور محمد الدمياطى, حقن مجهرى, ولادة بدون الم, نساء وتوليد, اطفال انابيب, تلقيح صناعى, منظار رحم, التجمع الخامس, المهندسين, مدينة نصر",
  openGraph: {
    title: "دكتور محمد الدمياطى - اشطر دكتور نساء وتوليد",
    description: "استشارى أمراض النساء والتوليد والحقن المجهرى",
    locale: "ar_EG",
    type: "website",
    url: "https://eldomiaty.clinic",
  },
  other: {
    "facebook-domain-verification": "xa02iv91mjo5zf10kvd45x3vqis2vf",
  },
  robots: { index: true, follow: true },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getServerUser();
  const cookieStore = await cookies();
  const initialHasRefreshCookie = cookieStore.has("refresh_token");

  // The locale is resolved once per request by the middleware and stamped
  // on `x-el-domiaty-locale`; read it here so `<html lang dir>`,
  // `initialLocale` and every other server consumer agree. The resolver
  // call below is the fallback for environments without middleware. The
  // `<html lang>` and `dir` attributes are server-rendered, so a
  // client-only locale would ship the wrong language and then flip it.
  const headersList = await headers();
  const locale =
    parseLocale(headersList.get(LOCALE_REQUEST_HEADER)) ??
    (await resolveRequestLocale(null, headersList.get('accept-language')));
  const isRTL = locale === 'ar';

  // Maintenance mode check on the server.
  //
  // The decision is three-state, not two (see src/lib/settings/maintenance.ts):
  // a failed read with a *cached* enabled flag serves the maintenance page,
  // while a failed read with no known flag serves the site. An admin always
  // sees the real site.
  const maintenanceRead = await getSystemSettingCached('maintenance_mode');
  const maintenance = parseMaintenanceMode(maintenanceRead.value);
  const lastKnownEnabled = maintenanceRead.readOk
    ? undefined
    : maintenanceRead.stale
      ? maintenance.enabled
      : undefined;

  const isMaintenance = resolveMaintenance({
    readOk: maintenanceRead.readOk,
    enabled: maintenance.enabled,
    lastKnownEnabled,
    role: user?.role,
  }).serveMaintenance;

  // The clinic's display name and WhatsApp number are administrable. They
  // are read here, on the server, and passed down through the clinic
  // context. The `CLINIC` constant remains the fallback for a missing row
  // or a failed read.
  const [clinicNameRead, whatsappRead] = await Promise.all([
    getSystemSettingCached('clinic_name'),
    getSystemSettingCached('whatsapp_number'),
  ]);

  const clinicName =
    typeof clinicNameRead.value === 'string' && clinicNameRead.value.trim()
      ? clinicNameRead.value.trim()
      : undefined;
  const whatsappNumber =
    typeof whatsappRead.value === 'string' && whatsappRead.value.trim()
      ? whatsappRead.value.trim()
      : undefined;

  return (
    <html lang={locale} dir={isRTL ? 'rtl' : 'ltr'}>
      <head>
        <link rel="icon" href="/favicon/favicon-transparence-bg.jpg" type="image/jpg" />
        <SchemaOrg />
        {/* Facebook Pixel */}
        <script
          dangerouslySetInnerHTML={{
            __html: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}
(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init','502846864259282');fbq('track','PageView');`,
          }}
        />
      </head>
      <body className={tajawal.variable}>
        <AuthProvider initialUser={user} initialHasRefreshCookie={initialHasRefreshCookie}>
          <Toaster position="top-center" />
          <LocaleProvider initialLocale={locale}>
            <ClinicProvider name={clinicName} whatsapp={whatsappNumber}>
              <LocaleWrapper>
                {isMaintenance ? (
                  <MaintenancePage />
                ) : (
                  <>
                    <Navbar />
                    <main className="px-4 pt-4">
                      <VerificationBanner />
                    </main>
                    {children}
                  </>
                )}
              </LocaleWrapper>
            </ClinicProvider>
          </LocaleProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
