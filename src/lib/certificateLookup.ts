export function verificationToken(input: string, origin: string) {
  const raw = input.trim();
  if (/^[A-Za-z0-9_-]{1,128}$/.test(raw)) return raw;
  try {
    const url = new URL(raw, origin);
    if (url.origin !== origin || url.username || url.password) return null;
    return url.pathname.match(/^\/verify\/([A-Za-z0-9_-]{1,128})\/?$/)?.[1] ?? null;
  } catch {
    return null;
  }
}

interface CertificateSummary {
  title: string;
  certificate_code: string;
  recipient_name: string;
  recipient_email: string;
  institute_name?: string;
  issuer_name?: string;
  issued_at: string;
  expires_at?: string | null;
  status: 'valid' | 'revoked';
}

export function certificateStatus(cert: Pick<CertificateSummary, 'status' | 'expires_at'>) {
  return cert.status === 'valid' && cert.expires_at && Date.parse(cert.expires_at) <= Date.now()
    ? 'expired'
    : cert.status;
}

export const defaultFilters = { query: '', status: 'all', sort: 'newest' };

export function filterCertificates<T extends CertificateSummary>(
  certificates: T[],
  { query, status, sort }: typeof defaultFilters,
) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  return certificates
    .filter((cert) => {
      if (status !== 'all' && status !== certificateStatus(cert)) return false;
      const text = [
        cert.title,
        cert.certificate_code,
        cert.recipient_name,
        cert.recipient_email,
        cert.institute_name,
        cert.issuer_name,
      ]
        .join(' ')
        .toLowerCase();
      return terms.every((term) => text.includes(term));
    })
    .sort((a, b) => {
      if (sort === 'title') return a.title.localeCompare(b.title);
      const difference = Date.parse(a.issued_at) - Date.parse(b.issued_at);
      return sort === 'oldest' ? difference : -difference;
    });
}
