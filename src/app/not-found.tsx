import Link from 'next/link';
export default function Missing() {
  return (
    <section className="access text-center space-y-5">
      <strong className="text-6xl text-brand-700">404</strong>
      <h1 className="text-3xl font-bold">Page unavailable</h1>
      <p>Check the address or ask the holder for an updated link.</p>
      <Link className="inline-block rounded-full bg-brand-700 text-white px-6 py-3" href="/">
        Return home
      </Link>
    </section>
  );
}
