export const metadata = { title: 'Privacy' };
export default function Privacy() {
  return (
    <article className="mx-auto max-w-2xl space-y-5 py-12 px-5">
      <h1 className="text-4xl font-bold">Privacy</h1>
      <p>
        CertTrust is a challenge project. Use sample data during evaluation. ThunderID handles sign-in.
        CertTrust stores account identifiers, issuer and recipient details, certificate fields, sharing
        choices, requests and verification activity in PostgreSQL. We use these records to operate
        wallets, check credentials and investigate errors.
      </p>
      <h2 className="font-bold text-xl">Who can see your data?</h2>
      <p>
        Issuers manage records for their institution. Anyone with a verification link can see its
        disclosed information. Publishing a portfolio makes selected links available to visitors. Disable
        links in your wallet to stop further access. Copies already made by others may remain.
      </p>
      <p>
        Vercel hosts the app, Railway hosts ThunderID and Neon hosts the database. Cloud drafting only
        sends the title and category to OpenAI when enabled and selected. Local drafts stay within
        CertTrust.
      </p>
      <h2 className="font-bold text-xl">Storage and controls</h2>
      <p>
        Cookies maintain sign-in and preferences. Device records include session identifiers in hashed
        form, browser family, estimated operating system and timestamps. Passkey registration stores
        public credentials. Offline summaries are encrypted in this browser and persist after sign-out.
        Remove them from Offline wallet.
      </p>
      <p>
        Certificate and audit records are retained for verification. Contact the issuing institution
        about corrections, access or deletion. For project support, use the{' '}
        <a href="https://github.com/AmjadAzward/cert-trust" className="underline">
          repository
        </a>
        . Never post credentials or private records publicly.
      </p>
    </article>
  );
}
