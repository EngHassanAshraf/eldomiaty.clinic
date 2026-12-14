import { prisma } from '@/lib/prisma/client';
import { Prisma } from '@prisma/client';
import { CLINIC } from '@/lib/data';

const DEFAULT_CACHE_TTL_MS = 30_000;

/**
 * A cached system-setting read.
 *
 * `value` is the last *successful* read. It is deliberately **not** cleared on
 * a failed read: the last-known value is what lets the caller distinguish
 * "the flag is false" from "we could not read the flag".
 */
interface CacheEntry {
  value: unknown | null;
  fetchedAt: number;
}

const cache = new Map<string, CacheEntry>();

/**
 * In-flight reads, so 20 concurrent requests produce **one** database read
 * rather than 20.
 */
const inFlight = new Map<string, Promise<unknown | null>>();

function cacheTtlMs(): number {
  const raw = process.env.SYSTEM_SETTINGS_CACHE_TTL_MS;
  if (!raw) return DEFAULT_CACHE_TTL_MS;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_CACHE_TTL_MS;
}

/**
 * Clears the cache. Test-only seam; also useful after a known write so the
 * next read observes it immediately.
 */
export function clearSystemSettingsCache(): void {
  cache.clear();
  inFlight.clear();
}

export interface SettingReadResult {
  /** The value read from the database, or the last known value on a failure. */
  value: unknown | null;
  /** True when the database read succeeded. */
  readOk: boolean;
  /** True when `value` came from the cache rather than a fresh read. */
  stale: boolean;
  /** The read error, when the read failed. */
  error?: unknown;
}

export async function getSystemSetting(key: string): Promise<unknown | null> {
  const row = await prisma.systemSetting.findUnique({
    where: { key },
    select: { value: true },
  });
  return row?.value ?? null;
}

/**
 * Reads a system setting through the cache.
 *
 * On a database failure the last successful value is returned with
 * `readOk: false` so the caller can apply an explicit outage policy instead of
 * silently treating a failure as "the setting is off".
 */
export async function getSystemSettingCached(key: string): Promise<SettingReadResult> {
  const now = Date.now();
  const entry = cache.get(key);
  const ttl = cacheTtlMs();

  if (entry && now - entry.fetchedAt < ttl) {
    return { value: entry.value, readOk: true, stale: true };
  }

  // Collapse concurrent misses onto a single read.
  let pending = inFlight.get(key);
  if (!pending) {
    pending = getSystemSetting(key).finally(() => {
      inFlight.delete(key);
    });
    inFlight.set(key, pending);
  }

  try {
    const value = await pending;
    cache.set(key, { value, fetchedAt: Date.now() });
    return { value, readOk: true, stale: false };
  } catch (error) {
    if (entry) {
      // Keep the last successful value — do NOT clear the cache.
      return { value: entry.value, readOk: false, stale: true, error };
    }
    return { value: null, readOk: false, stale: false, error };
  }
}

export async function setSystemSetting(key: string, value: Prisma.InputJsonValue): Promise<void> {
  await prisma.systemSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
  cache.set(key, { value, fetchedAt: Date.now() });
}

export interface SiteSettings {
  registrationEnabled: boolean;
  maintenanceMode: { enabled: boolean; message?: string };
  clinicName: string;
  whatsappNumber: string;
}

export async function parseSiteSettings(): Promise<SiteSettings> {
  const [registrationValue, maintenanceValue, clinicNameValue, whatsappValue] =
    await Promise.all([
      getSystemSetting('allow_registrations'),
      getSystemSetting('maintenance_mode'),
      getSystemSetting('clinic_name'),
      getSystemSetting('whatsapp_number'),
    ]);
  return {
    registrationEnabled: parseAllowRegistrations(registrationValue),
    maintenanceMode: parseMaintenanceMode(maintenanceValue),
    clinicName:
      typeof clinicNameValue === 'string' && clinicNameValue.trim()
        ? clinicNameValue.trim()
        : CLINIC.name,
    whatsappNumber:
      typeof whatsappValue === 'string' && whatsappValue.trim()
        ? whatsappValue.trim()
        : CLINIC.whatsapp,
  };
}

export function parseAllowRegistrations(value: unknown): boolean {
  return value === null ? true : Boolean(value);
}

export function parseMaintenanceMode(value: unknown): { enabled: boolean; message?: string } {
  // Backward compatible: legacy boolean stored in DB
  if (typeof value === 'boolean') {
    return { enabled: value };
  }

  if (value && typeof value === 'object') {
    const v = value as Record<string, unknown>;
    if (typeof v.enabled === 'boolean') {
      const msg = typeof v.message === 'string' && v.message.trim() ? v.message.trim() : undefined;
      return { enabled: v.enabled, message: msg };
    }
  }

  return { enabled: false };
}
