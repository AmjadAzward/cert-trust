export const metadata = { title: 'Terms' };
export default function Terms() {
  return (
    <article className="mx-auto max-w-2xl space-y-5 py-12 px-5">
      <h1 className="text-4xl font-bold">Terms of use</h1>
      <p>
        CertTrust is an educational demonstration. Use only accounts and data you have permission to
        manage. Do not impersonate an institution or issue misleading credentials.
      </p>
      <h2 className="font-bold text-xl">Issuers and holders</h2>
      <p>
        Issuers are responsible for checking recipients and record accuracy. Holders decide which fields
        to share and must protect verification links, passwords and recovery codes.
      </p>
      <h2 className="font-bold text-xl">Verification limits</h2>
      <p>
        Check live status before relying on a credential. An authentic signature alone cannot establish
        accreditation, the holder’s identity or current enrollment. Offline copies, wallet badges and
        practice certificates are unsuitable for official decisions.
      </p>
      <p>
        Availability can change during development. Retain your own records. See our{' '}
        <a className="underline" href="/privacy">
          privacy notice
        </a>
        .
      </p>
    </article>
  );
}
