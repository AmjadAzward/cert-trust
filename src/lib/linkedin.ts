export function linkedInUrl(
  cert: {
    title: string;
    certificate_code: string;
    institute_name: string;
    issued_at: string;
    expires_at: string | null;
  },
  token: string,
  origin: string,
) {
  const fields = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: cert.title,
    organizationName: cert.institute_name,
    certId: cert.certificate_code,
    certUrl: new URL('/verify/' + encodeURIComponent(token), origin).href,
  });
  for (const [prefix, value] of [
    ['issue', cert.issued_at],
    ['expiration', cert.expires_at],
  ]) {
    if (!value) continue;
    const date = new Date(value);
    fields.set(prefix + 'Year', String(date.getUTCFullYear()));
    fields.set(prefix + 'Month', String(date.getUTCMonth() + 1));
  }
  return 'https://www.linkedin.com/profile/add/?' + fields;
}
