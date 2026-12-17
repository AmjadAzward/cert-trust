A recruiter asks for proof that you passed Robotics. Your transcript includes your grade, your student number and results from five other courses. Which part do you send?

That question led me to build [CertTrust](https://cert-trust.vercel.app/challenge) for the ThunderID Community Challenge. I wanted a student to share just enough information for a recruiter to check a course, with a way to tell if someone had edited the certificate.

![CertTrust with the issuer, wallet and verifier entry points](https://cert-trust.vercel.app/preview.png)

[Watch the two-minute walkthrough](https://cert-trust.vercel.app/certtrust-demo.mp4) or [try the sample without an account](https://cert-trust.vercel.app/demo).

## First I had to decide who could sign

CertTrust uses the ThunderID Next.js SDK for sign-in. When a registrar submits a certificate, the server checks the access token against ThunderID’s public keys, checks authorization and resolves the institution. CertTrust signs the certificate with a separate Ed25519 key.

That separation matters when the registrar asks for help writing a certificate. The drafting assistant has its own OAuth client. Its entire permission set is `certtrust:drafts:create`. The registrar reviews the text and submits a separate issuance request.

You can see the difference in the [agent playground](https://cert-trust.vercel.app/demo#agent). Choose **Check live ThunderID permissions**, then switch from Draft to Issue. The browser receives the permission decisions. The service token stays on the server.

## Hiding a grade takes more than a hash

A grade has a tiny set of likely values. If the certificate included the hash of a grade alone, someone could hash A, B and C and compare the results.

CertTrust generates a random salt for each optional field. This is the core of the commitment in [crypto.ts](https://github.com/AmjadAzward/cert-trust/blob/main/src/lib/crypto.ts).

```ts
const salt = crypto.randomBytes(16).toString('hex');
const commitment = hashSha256(`${salt}:${key}:${canonicalizeJson(val)}`);
```

The signature covers those commitments. If the student reveals a grade, the verifier receives the value and salt to recompute the hash. Otherwise the salt stays private. The certificate title and summary are public, so issuers need to keep sensitive information out of both.

Try changing the course in the demo. The signature fails. Undo the change and simulate revocation instead. The signature still checks out, but the certificate has been withdrawn. A recruiter needs both checks.

## A second experiment with ThunderID

I also built a [browser wallet](https://cert-trust.vercel.app/credentials) for a short-lived account credential. This flow needs a ThunderID account with first and family names.

The browser generates a holder key. ThunderID issues an SD-JWT credential through OpenID4VCI. When I approve a first-name request, the wallet leaves out the family-name disclosure, signs the verifier’s challenge and encrypts the presentation. ThunderID verifies it through OpenID4VP. CertTrust validates the signed result and matches it to the original transaction.

The proof also contains a subject identifier and a public key. Selective disclosure does not guarantee anonymity. This profile experiment proves what the account says, while course awards remain separate, individually revocable records.

## The bug that only showed up after deployment

Some sign-ins worked locally and failed on Vercel. The authorization request could reach one worker and the callback another. The second worker couldn’t always read the temporary PKCE state. I moved that state into PostgreSQL with a short expiry and made the storage adapter available when a cold server action initializes the SDK.

The profile wallet had a different problem. The browser withheld the strict session cookie when it came back from ThunderID. A same-origin handoff let the server resume the exchange with the original session and check that both sign-ins belonged to the same account.

I’ve put the [sequence diagrams](https://github.com/AmjadAzward/cert-trust/blob/main/docs/architecture.md), [source code](https://github.com/AmjadAzward/cert-trust) and [interactive walkthrough](https://cert-trust.vercel.app/challenge) online. If you were reviewing a job application, which details would you actually need to see?
