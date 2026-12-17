'use client';
import Link from 'next/link';
import { useEffect } from 'react';
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('CertTrust render failure', error.digest || error.name);
  }, [error]);
  return (
    <section className="access text-center space-y-5">
      <h1 className="font-bold text-3xl">We couldn’t load this page</h1>
      <p>Try again or return to the homepage.</p>
      <button className="bg-brand-700 text-white rounded-full px-6 py-3" onClick={reset}>
        Try again
      </button>{' '}
      <Link href="/">Home</Link>
    </section>
  );
}
