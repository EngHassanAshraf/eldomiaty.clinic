import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { Prisma } from '@prisma/client';
import { requireAdmin } from '@/lib/auth/request';
import { handleRouteError } from '@/lib/api/handle-route-error';
import { parseSiteSettings } from '@/lib/settings/system-settings';
import { logError } from '@/lib/log';

type SettingsKey = 'registrationEnabled' | 'maintenanceMode' | 'clinicName' | 'whatsappNumber';

const SETTINGS_KEYS: SettingsKey[] = [
  'registrationEnabled',
  'maintenanceMode',
  'clinicName',
  'whatsappNumber',
];

const MAX_SETTING_VALUE_LENGTH = 120;

function mapSettingKey(key: SettingsKey): string {
  switch (key) {
    case 'registrationEnabled':
      return 'allow_registrations';
    case 'maintenanceMode':
      return 'maintenance_mode';
    case 'clinicName':
      return 'clinic_name';
    case 'whatsappNumber':
      return 'whatsapp_number';
  }
}

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(req);
    const settings = await parseSiteSettings();
    return NextResponse.json(settings);
  } catch (e) {
    return handleRouteError(e, 'Failed to load settings');
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAdmin(req);
    const requestId = crypto.randomUUID();

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid input', requestId }, { status: 400 });
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid input', requestId }, { status: 400 });
    }

    const record = body as Record<string, unknown>;
    const keys = Object.keys(record) as SettingsKey[];

    const unknownKeys = keys.filter((k) => !SETTINGS_KEYS.includes(k));
    if (unknownKeys.length > 0) {
      return NextResponse.json(
        { error: `Unknown setting keys: ${unknownKeys.join(', ')}`, requestId },
        { status: 400 }
      );
    }
    if (keys.length === 0) {
      return NextResponse.json({ error: 'No settings to update', requestId }, { status: 400 });
    }

    const updates: Record<string, Prisma.InputJsonValue> = {};
    for (const key of keys) {
      const value = record[key];
      if (key === 'registrationEnabled') {
        if (typeof value !== 'boolean') {
          return NextResponse.json(
            { error: 'registrationEnabled must be a boolean', requestId },
            { status: 400 }
          );
        }
        updates[mapSettingKey(key)] = value;
      } else if (key === 'maintenanceMode') {
        if (typeof value !== 'boolean') {
          return NextResponse.json(
            { error: 'maintenanceMode must be a boolean', requestId },
            { status: 400 }
          );
        }
        updates[mapSettingKey(key)] = { enabled: value };
      } else if (key === 'clinicName' || key === 'whatsappNumber') {
        if (typeof value !== 'string' || value.length === 0 || value.length > MAX_SETTING_VALUE_LENGTH) {
          return NextResponse.json(
            { error: `${key} must be a non-empty string up to ${MAX_SETTING_VALUE_LENGTH} characters`, requestId },
            { status: 400 }
          );
        }
        updates[mapSettingKey(key)] = value.trim();
      }
    }

    await prisma.$transaction(async (tx) => {
      for (const [dbKey, value] of Object.entries(updates)) {
        await tx.systemSetting.upsert({
          where: { key: dbKey },
          update: { value },
          create: { key: dbKey, value },
        });
      }
    });

    await prisma.auditLog
      .create({
        data: {
          userId: user.userId,
          action: 'SETTINGS_UPDATED',
          entityType: 'SystemSetting',
          entityId: 'settings',
          metadata: { keys: Object.keys(updates).sort() },
        },
      })
      .catch((e: unknown) => {
        // Class B audit: the business change already committed. Surface the
        // dropped row with a stable, greppable marker so it is countable.
        logError({
          route: '/api/settings',
          method: 'PATCH',
          requestId,
          errorName: 'AuditWriteFailed',
          code: 'SETTINGS_UPDATED',
          stack: e instanceof Error ? e.stack : undefined,
        });
      });

    const settings = await parseSiteSettings();
    return NextResponse.json({ ...settings, requestId });
  } catch (e) {
    return handleRouteError(e, 'Failed to update settings', 400);
  }
}
