import { NextResponse } from 'next/server';
import {
  getSystemSettingCached,
  parseMaintenanceMode,
} from '@/lib/settings/system-settings';

const GENERIC_MAINTENANCE_MESSAGE = 'الموقع تحت الصيانة حاليًا. يرجى المحاولة لاحقًا.';

export async function GET() {
  // A database outage must not turn this into a 500: the maintenance page
  // fetches this endpoint on mount, and a 500 would make the page fall back
  // to a generic state by accident. Return a coherent 200 instead.
  const maintenanceRead = await getSystemSettingCached('maintenance_mode');
  const clinicNameRead = await getSystemSettingCached('clinic_name');

  if (!maintenanceRead.readOk) {
    return NextResponse.json({
      enabled: true,
      message: GENERIC_MAINTENANCE_MESSAGE,
      clinicName: 'العيادة',
    });
  }

  const maintenance = parseMaintenanceMode(maintenanceRead.value);
  const clinicNameValue = clinicNameRead.value;
  const clinicName =
    typeof clinicNameValue === 'string' && clinicNameValue.trim()
      ? clinicNameValue.trim()
      : 'العيادة';

  return NextResponse.json({
    enabled: maintenance.enabled,
    message: maintenance.message,
    clinicName,
  });
}
