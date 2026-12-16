import { expect, it } from 'vitest';
import { defaultFilters, filterCertificates, verificationToken } from '@/lib/certificateLookup';

const origin = 'https://cert-trust.vercel.app';
it('reads tokens and local verification links with query parameters', () => {
  expect(verificationToken(' abc_42-1 ', origin)).toBe('abc_42-1');
  expect(verificationToken(origin + '/verify/demo?from=qr', origin)).toBe('demo');
});
it('rejects other origins, malformed paths and oversized tokens', () => {
  for (const input of ['https://example.org/verify/test', '/verify/test/extra', 'a'.repeat(129), '   ']) {
    expect(verificationToken(input, origin)).toBeNull();
  }
});

const base = { certificate_code: 'CT-123', recipient_email: 'student@example.com', recipient_name: 'Amelia Chen' };
const a = { ...base, title: 'Art', status: 'revoked' as const, issued_at: '2025-01-01' };
const b = { ...base, title: 'Math', status: 'valid' as const, issued_at: '2026-01-01' };
it('combines multi-word searches and status filters', () => {
  expect(filterCertificates([a,b], { ...defaultFilters, status: 'valid', query: 'CHEN ct-123' })).toEqual([b]);
  expect(filterCertificates([a,b], { ...defaultFilters, status: 'valid', query: 'art' })).toEqual([]);
});
it('orders results without rearranging the source', () => {
  const source = [a,b];
  expect(filterCertificates(source, defaultFilters)).toEqual([b,a]);
  expect(filterCertificates([b,a], { ...defaultFilters, sort: 'title' })).toEqual([a,b]);
  expect(source).toEqual([a,b]);
});
