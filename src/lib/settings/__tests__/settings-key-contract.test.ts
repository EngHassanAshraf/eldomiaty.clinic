import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The settings key contract.
 *
 * The settings page writes `clinicName` and `whatsappNumber`; the API
 * translates them to the `clinic_name` and `whatsapp_number` database keys;
 * the layout reads those same database keys.
 *
 * A rename on one side and not the other produces a setting that is
 * **written but never read** — the admin changes the clinic name, the write
 * succeeds, the audit row is written, and the site keeps showing the old
 * value. That is a silent failure with no error anywhere, which is exactly
 * the class of defect a test like this exists to catch.
 */

const SRC = join(process.cwd(), 'src');

function read(relativePath: string): string {
  return readFileSync(join(SRC, relativePath), 'utf8');
}

describe('the settings key contract', () => {
  const settingsRoute = read(join('app', 'api', 'settings', 'route.ts'));
  const layout = read(join('app', 'layout.tsx'));

  it('the API maps the clinic name to the clinic_name key', () => {
    expect(settingsRoute).toContain("'clinic_name'");
  });

  it('the API maps the WhatsApp number to the whatsapp_number key', () => {
    expect(settingsRoute).toContain("'whatsapp_number'");
  });

  it('the layout reads the clinic_name key', () => {
    expect(layout).toContain("getSystemSettingCached('clinic_name')");
  });

  it('the layout reads the whatsapp_number key', () => {
    expect(layout).toContain("getSystemSettingCached('whatsapp_number')");
  });

  it('the layout reads the maintenance_mode key', () => {
    expect(layout).toContain("getSystemSettingCached('maintenance_mode')");
  });

  it('the API maps the registration flag to the allow_registrations key', () => {
    expect(settingsRoute).toContain("'allow_registrations'");
  });

  it('the register route reads the allow_registrations key', () => {
    const registerRoute = read(join('app', 'api', 'auth', 'register', 'route.ts'));
    expect(registerRoute).toContain("getSystemSetting('allow_registrations')");
  });
});

describe('the administrable clinic fields', () => {
  it('no component reads the clinic name from the constant any more', () => {
    const components = [
      'Navbar.tsx',
      'Footer.tsx',
      'Contact.tsx',
      'WhatsAppFAB.tsx',
      'Hero.tsx',
      'Branches.tsx',
      'Testimonials.tsx',
      'MobileCTA.tsx',
    ];

    for (const name of components) {
      const source = read(join('components', name));
      expect(source, `${name} still reads CLINIC.name`).not.toContain('CLINIC.name');
      expect(source, `${name} still reads CLINIC.whatsappLink`).not.toContain(
        'CLINIC.whatsappLink'
      );
    }
  });

  it('every component that uses the clinic context declares the hook', () => {
    const components = [
      'Navbar.tsx',
      'Footer.tsx',
      'Contact.tsx',
      'WhatsAppFAB.tsx',
      'Hero.tsx',
      'Branches.tsx',
      'Testimonials.tsx',
      'MobileCTA.tsx',
    ];

    for (const name of components) {
      const source = read(join('components', name));
      expect(source, `${name} uses clinic.* without calling useClinic()`).toContain(
        'const clinic = useClinic();'
      );
    }
  });
});
