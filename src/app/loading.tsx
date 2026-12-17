export default function Loading() {
  return (
    <div role="status" className="mx-auto max-w-5xl px-5 py-12 motion-safe:animate-pulse space-y-5">
      <span className="sr-only">Loading CertTrust</span>
      <div className="h-10 w-2/3 rounded-full bg-brand-100" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-48 bg-slate-100 rounded-3xl" />
        ))}
      </div>
    </div>
  );
}
