"use client";
import { createContext, useContext, ReactNode } from "react";
import { CLINIC } from "@/lib/data";

/**
 * The clinic settings context.
 *
 * The clinic's name and WhatsApp number are **administrable** — the settings
 * page writes them to the database. But the components that display them
 * (`Navbar`, `Footer`, `Contact`, `WhatsAppFAB`, `Hero`, `Branches`,
 * `Testimonials`, `MobileCTA`) read the `CLINIC` constant from
 * `src/lib/data.ts`.
 *
 * That means the settings page's `clinicName` and `whatsappNumber` fields
 * currently do **nothing**: the admin can change them, the write succeeds,
 * the audit row is written — and the site keeps showing the old value. The
 * settings page's own aside claims the clinic name appears in the navbar,
 * the footer and the contact card, which is currently false.
 *
 * This context is the fix: the **server** reads the settings and passes
 * them down, and the components read the context instead of the constant.
 * The constant remains the **fallback** for the case where the setting row
 * is missing or the read failed — so a database outage does not blank the
 * clinic's name out of the header.
 */

export interface ClinicSettings {
  name: string;
  whatsapp: string;
  whatsappLink: string;
}

type ClinicContextValue = ClinicSettings;

const ClinicContext = createContext<ClinicSettings>({
  name: CLINIC.name,
  whatsapp: CLINIC.whatsapp,
  whatsappLink: CLINIC.whatsappLink,
});

/**
 * Builds the WhatsApp link for a number.
 *
 * The default message matches the one in the `CLINIC` constant, so an
 * administrator who changes the number does not lose the pre-filled message.
 */
export function buildWhatsappLink(whatsapp: string): string {
  const digits = whatsapp.replace(/\D/g, '');
  const message =
    'Hello,%20I%20would%20like%20to%20book%20an%20appointment%20with%20Dr.%20Mohamed.%20Could%20you%20please%20assist%20me?';
  return `https://wa.me/${digits}?text=${message}`;
}

export function ClinicProvider({
  children,
  name,
  whatsapp,
}: {
  children: ReactNode;
  name?: string;
  whatsapp?: string;
}) {
  const resolvedName = name?.trim() || CLINIC.name;
  const resolvedWhatsapp = whatsapp?.trim() || CLINIC.whatsapp;

  return (
    <ClinicContext.Provider
      value={{
        name: resolvedName,
        whatsapp: resolvedWhatsapp,
        whatsappLink: buildWhatsappLink(resolvedWhatsapp),
      }}
    >
      {children}
    </ClinicContext.Provider>
  );
}

/**
 * The clinic's current settings.
 *
 * Falls back to the `CLINIC` constant for any field that was not supplied,
 * so a component rendered outside the provider still works.
 */
export function useClinic(): ClinicContextValue {
  return useContext(ClinicContext);
}
