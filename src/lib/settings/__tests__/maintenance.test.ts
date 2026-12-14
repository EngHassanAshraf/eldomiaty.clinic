import { describe, expect, it } from 'vitest';
import { isMaintenanceActive, resolveMaintenance } from '../maintenance';

describe('isMaintenanceActive', () => {
  it('is false when the flag is off', () => {
    expect(isMaintenanceActive(false, 'USER')).toBe(false);
    expect(isMaintenanceActive(false, 'ADMIN')).toBe(false);
  });

  it('is false for an admin even when the flag is on', () => {
    expect(isMaintenanceActive(true, 'ADMIN')).toBe(false);
  });

  it('is true for a non-admin when the flag is on', () => {
    expect(isMaintenanceActive(true, 'USER')).toBe(true);
    expect(isMaintenanceActive(true, undefined)).toBe(true);
    expect(isMaintenanceActive(true, null)).toBe(true);
  });
});

describe('resolveMaintenance', () => {
  it('uses the fresh value when the read succeeds', () => {
    const enabled = resolveMaintenance({ readOk: true, enabled: true, role: 'USER' });
    expect(enabled.serveMaintenance).toBe(true);
    expect(enabled.branch).toBe('read-ok');

    const disabled = resolveMaintenance({ readOk: true, enabled: false, role: 'USER' });
    expect(disabled.serveMaintenance).toBe(false);
    expect(disabled.branch).toBe('read-ok');
  });

  it('serves the maintenance page when the read fails and the flag is known enabled', () => {
    const decision = resolveMaintenance({
      readOk: false,
      lastKnownEnabled: true,
      role: 'USER',
    });

    expect(decision.serveMaintenance).toBe(true);
    expect(decision.branch).toBe('read-failed-known-enabled');
  });

  it('serves the site when the read fails and the flag is known disabled', () => {
    const decision = resolveMaintenance({
      readOk: false,
      lastKnownEnabled: false,
      role: 'USER',
    });

    expect(decision.serveMaintenance).toBe(false);
    expect(decision.branch).toBe('read-failed-known-disabled');
  });

  it('serves the site when the read fails and there is no cached value', () => {
    const decision = resolveMaintenance({ readOk: false, role: 'USER' });

    expect(decision.serveMaintenance).toBe(false);
    expect(decision.branch).toBe('read-failed-unknown');
  });

  it('never locks out an admin in any branch', () => {
    const branches = [
      { readOk: true, enabled: true },
      { readOk: false, lastKnownEnabled: true },
      { readOk: false, lastKnownEnabled: false },
      { readOk: false },
    ];

    for (const branch of branches) {
      const decision = resolveMaintenance({ ...branch, role: 'ADMIN' });
      expect(decision.serveMaintenance).toBe(false);
    }
  });
});
