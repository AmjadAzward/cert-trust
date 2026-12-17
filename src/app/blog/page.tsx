import Link from 'next/link';
export const metadata = {
  title: 'Building CertTrust with ThunderID',
  alternates: { canonical: '/blog' },
};
export default function Blog() {
  return (
    <article className="mx-auto max-w-3xl px-5 py-12 space-y-6 leading-8">
      <p className="font-bold text-brand-700">ThunderID Community Challenge · Build story</p>
      <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight">
        How do you prove you finished a course without sharing your grade?
      </h1>
      <p>
        Imagine applying for an internship. The recruiter wants proof that you completed Robotics. Your
        transcript also shows your grade. Sending the whole document gives away more than the recruiter
        asked for. Cropping the grade leaves them wondering what else changed.
      </p>
      <p>
        I built CertTrust around that awkward choice. The university signs a record once. The student
        decides which optional fields to reveal each time they share it.
      </p>
      <video
        controls
        playsInline
        preload="metadata"
        className="rounded-2xl w-full bg-indigo-950"
        src="/certtrust-demo.mp4"
        aria-label="Narrated walkthrough of CertTrust and ThunderID"
        poster="/walkthrough.jpg"
      >
        <track kind="captions" src="/walkthrough.vtt" srcLang="en" label="English" />
      </video>
      <a className="underline text-brand-700" href="/transcript.txt">
        Read the transcript
      </a>
      <h2 className="text-2xl font-bold">Who gets to sign?</h2>
      <p>
        ThunderID handles sign-in. On the server, CertTrust checks the access token against ThunderID’s
        public keys and checks the issuer and configured audience. A signed-in student can open their
        wallet. The issuance endpoint checks for issuer privileges before the application signs anything.
      </p>
      <p>
        The drafting assistant raised a different question. If a registrar can issue certificates, should
        software that helps with wording inherit that power? I gave the assistant its own ThunderID
        client. It requests just <code className="break-all">certtrust:drafts:create</code>. Drafting
        uses local templates by default. Sending a draft to a cloud model takes an explicit choice.
      </p>
      <p>
        In the{' '}
        <Link className="text-brand-700 underline" href="/demo#agent">
          agent playground
        </Link>
        , check the live permissions, then switch from Draft to Issue. The server evaluates the same
        authorization functions the app uses. The browser receives the decisions and never sees the
        service token.
      </p>
      <h2 className="text-2xl font-bold">How the grade stays private</h2>
      <p>
        Grades are easy to guess. A verifier could hash A, B and C and compare the results with an
        ordinary hash. CertTrust adds a random salt to each field before hashing it. The Ed25519
        signature covers the commitments. When a student reveals a field, the verifier gets the value and
        its salt to check against the signed commitment.
      </p>
      <p>
        Try the{' '}
        <Link href="/demo" className="text-brand-700 underline">
          interactive demo
        </Link>
        . Leave the grade hidden and verify the sample. Then change the course. The original signature
        fails. Undo the change and simulate revocation. This time the signature still checks out, but the
        university has withdrawn the credential.
      </p>
      <h2 className="text-2xl font-bold">What if you only need my first name?</h2>
      <p>
        I tried a second approach for account details. In the{' '}
        <Link className="underline text-brand-700" href="/credentials">
          browser wallet
        </Link>
        , ThunderID issues a ten-minute SD-JWT through OpenID4VCI. The browser generates the holder key.
        After I approve a request, it leaves out the family name, signs the verifier’s challenge and
        encrypts the OpenID4VP presentation. ThunderID verifies it, and CertTrust checks the signed
        result for that transaction.
      </p>
      <p>
        The presentation includes a subject identifier and public key. A name can come from the account
        owner, so the result alone cannot prove legal identity or enrollment. The{' '}
        <Link href="/challenge#architecture" className="underline text-brand-700">
          architecture diagrams
        </Link>{' '}
        show why I kept this flow separate from course certificates.
      </p>
      <h2 className="text-2xl font-bold">What a link can prove</h2>
      <p>
        A link shows the issuer’s record and its current status. Anyone with the link can view the shared
        fields, so the wallet offers expiry, revocation and single-use links. Even a single-use link
        cannot stop someone saving a screenshot. That’s why choosing what to disclose comes first.
      </p>
      <p>
        The demo uses a temporary browser key and sample data. Real issuance uses the server’s signing
        key. You can inspect the difference in the{' '}
        <a className="underline text-brand-700" href="https://github.com/AmjadAzward/cert-trust">
          CertTrust source code
        </a>
        .
      </p>
    </article>
  );
}
