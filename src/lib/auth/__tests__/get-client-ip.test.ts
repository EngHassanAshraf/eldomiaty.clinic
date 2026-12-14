import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { getClientIp } from '../request';

function requestWith(headers: Record<string, string>): NextRequest {
  return new NextRequest('http://localhost/test', { headers });
}

describe('getClientIp', () => {
  it('prefers x-vercel-forwarded-for', () => {
    const req = requestWith({
      'x-vercel-forwarded-for': '1.1.1.1',
      'x-forwarded-for': '2.2.2.2',
      'x-real-ip': '3.3.3.3',
    });
    expect(getClientIp(req)).toBe('1.1.1.1');
  });

  it('falls back to the first x-forwarded-for entry', () => {
    const req = requestWith({
      'x-forwarded-for': '2.2.2.2, 4.4.4.4, 5.5.5.5',
      'x-real-ip': '3.3.3.3',
    });
    expect(getClientIp(req)).toBe('2.2.2.2');
  });

  it('falls back to x-real-ip', () => {
    const req = requestWith({ 'x-real-ip': '3.3.3.3' });
    expect(getClientIp(req)).toBe('3.3.3.3');
  });

  it('returns null when no header is present', () => {
    expect(getClientIp(requestWith({}))).toBeNull();
  });

  it('returns null when the headers are present but empty', () => {
    const req = requestWith({
      'x-vercel-forwarded-for': '   ',
      'x-forwarded-for': ' , ',
      'x-real-ip': '',
    });
    expect(getClientIp(req)).toBeNull();
  });

  it('trims the returned value', () => {
    const req = requestWith({ 'x-forwarded-for': '  2.2.2.2  ' });
    expect(getClientIp(req)).toBe('2.2.2.2');
  });
});
