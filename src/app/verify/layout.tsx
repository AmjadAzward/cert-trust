import type { ReactNode } from 'react';

export const metadata = { title: { default: 'Verify Certificate', template: '%s | CertTrust' } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
