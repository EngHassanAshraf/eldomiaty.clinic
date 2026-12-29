import type { Metadata } from "next";
import { UI, type Locale } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import Hero from "@/components/Hero";
import Stats from "@/components/Stats";
import About from "@/components/About";
import Services from "@/components/Services";
import VideoSection from "@/components/VideoSection";
import Branches from "@/components/Branches";
import Testimonials from "@/components/Testimonials";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";
import WhatsAppFAB from "@/components/WhatsAppFAB";

/**
 * The homepage is locale-prefixed (`/ar`, `/en`), so its canonical and
 * hreflang alternates live here rather than in the root layout (whose
 * metadata remains the fallback for the unprefixed surfaces).
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const locale: Locale = lang === "en" ? "en" : "ar";
  const t = UI[locale];
  const canonical = `${SITE_URL}/${locale}`;
  return {
    title: t.siteTitle,
    description: t.siteDescription,
    alternates: {
      canonical,
      languages: {
        ar: `${SITE_URL}/ar`,
        en: `${SITE_URL}/en`,
        "x-default": `${SITE_URL}/ar`,
      },
    },
    openGraph: {
      title: t.siteTitle,
      description: t.siteDescription,
      locale: locale === "en" ? "en_US" : "ar_EG",
      type: "website",
      url: canonical,
      images: [
        {
          url: `${SITE_URL}/images/og-default.jpg`,
          width: 1200,
          height: 630,
          alt: t.siteTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: t.siteTitle,
      description: t.siteDescription,
      images: [`${SITE_URL}/images/og-default.jpg`],
    },
  };
}

export default function Home() {
  return (
    <>
      <main id="main-content" className="pb-20 md:pb-0">
        <Hero />
        <About />
        <Stats />
        <VideoSection />
        <Services />
        <Branches />
        <Testimonials />
        <Contact />
      </main>
      <Footer />
      <WhatsAppFAB />
      {/* <MobileCTA /> */}
    </>
  );
}
