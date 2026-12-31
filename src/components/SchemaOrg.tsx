import { SITE_URL } from "@/lib/site";
import { CLINIC } from "@/lib/data";

export default function SchemaOrg({ locale }: { locale: "ar" | "en" }) {
  // Entity @ids stay on the apex (`/#clinic`, `/#doctor`) so they are
  // stable across locales; the public `url` follows the served locale
  // prefix, matching that page's canonical.
  const localizedUrl = `${SITE_URL}/${locale}`;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "MedicalClinic",
        "@id": `${SITE_URL}/#clinic`,
        name: "عيادة دكتور محمد الدمياطي للنساء والتوليد",
        url: localizedUrl,
        telephone: CLINIC.whatsapp,
        email: CLINIC.email,
        // Branch coordinates already maintained for the map (data.ts
        // locations[]), surfaced here so local search can place the
        // clinic without a second copy drifting. Order matches the
        // address[] entries below (ids 1-4).
        location: CLINIC.locations.map((loc) => ({
          "@type": "Place",
          geo: {
            "@type": "GeoCoordinates",
            latitude: loc.lat,
            longitude: loc.lng,
          },
        })),
        description:
          "عيادة متخصصة في أمراض النساء والتوليد والحقن المجهرى والمناظير بالقاهرة",
        medicalSpecialty: "Obstetrics and Gynecology",
        address: [
          {
            "@type": "PostalAddress",
            addressLocality: "التجمع الخامس",
            addressRegion: "القاهرة",
            addressCountry: "EG",
            streetAddress:
              "كايرو ميديكال سنتر خلف المستشفى الجوى - شارع التسعين الشمالى",
          },
          {
            "@type": "PostalAddress",
            addressLocality: "المهندسين",
            addressRegion: "القاهرة",
            addressCountry: "EG",
            streetAddress: "53 ش عبدالمُنعم رياض Notion Medical Tower الدور السادس عيادة 606",
          },
          
          {
            "@type": "PostalAddress",
            addressLocality: "مدينة نصر",
            addressRegion: "القاهرة",
            addressCountry: "EG",
            streetAddress: "40 شارع عباس العقاد أمام كوستا كافية",
          },
          {
            "@type": "PostalAddress",
            addressLocality: "مدينتى",
            addressRegion: "القاهرة",
            addressCountry: "EG",
            streetAddress: "ميديكال سنتر 1 مدينتى",
          },
        ],
        sameAs: [
          "https://www.facebook.com/EldomiatyClinic/",
          "https://www.instagram.com/eldomiatyclinic/",
          "https://www.youtube.com/channel/UCd-XnwyMN1DOcPkfruFoHJQ",
        ],
        hasMap:
          "https://www.google.com/maps?q=Eldomiaty+Clinic+Dr+Mohamed+Eldomiaty",
        availableService: [
          { "@type": "MedicalTherapy", name: "الحقن المجهرى" },
          { "@type": "MedicalTherapy", name: "ولادة بدون ألم" },
          { "@type": "MedicalTherapy", name: "أطفال الأنابيب" },
          { "@type": "MedicalTherapy", name: "منظار الرحم" },
          { "@type": "MedicalTherapy", name: "منظار البطن" },
          { "@type": "MedicalTherapy", name: "متابعة الحمل" },
        ],
      },
      {
        "@type": "Physician",
        "@id": `${SITE_URL}/#doctor`,
        name: "د. محمد الدمياطي",
        url: localizedUrl,
        telephone: "+201066746007",
        medicalSpecialty: "Obstetrics and Gynecology",
        alumniOf: {
          "@type": "CollegeOrUniversity",
          name: "كلية طب القصر العينى - جامعة القاهرة",
        },
        memberOf: [
          {
            "@type": "MedicalOrganization",
            name: "Royal College of Obstetricians and Gynaecologists",
          },
          {
            "@type": "MedicalOrganization",
            name: "American Society for Reproductive Medicine",
          },
        ],
        worksFor: { "@id": `${SITE_URL}/#clinic` },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
