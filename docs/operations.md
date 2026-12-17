# CertTrust configuration

## Institutions

Run `npm run db:migrate` before upgrading. A single unmapped institute keeps the original demo behavior. To enable organization isolation, provision the organizations and issuer grants in ThunderID, ensure access tokens contain the organization identifier in `ouId`, then pass an array of mappings to `npm run institutions` via the server environment. Use exact existing names and slugs. For example, in a local test database:

```sh
CERTTRUST_INSTITUTIONS='[{"slug":"lidt-lk","name":"Lanka Institute of Data & Technology","ouId":"replace-first"},{"slug":"college-two","name":"College Two","ouId":"replace-second"}]' npm run institutions
```

The transaction refuses to reassign existing organizations or leave unmapped institutions. Once mapped, accounts without a matching signed organization claim cannot use issuer records. Confirm the mapping with test users before rollout. Each institution controls its own templates, logos, accent colors, signatures, issued records, requests and activity. The deployment uses one application signing key. Students may hold certificates from multiple institutions.

## Optional connections

All four gateway connectors remain hidden until both their HTTPS URL and server token are supplied. Use a trusted institutional gateway that implements the following HTTP contract. The environment values point to your adapter endpoints, not directly to the platform APIs. Do not put tokens in browser variables.

| Environment prefix | Expected gateway result |
| --- | --- |
| `CERTTRUST_APPLE` | Signed [Apple pass](https://developer.apple.com/documentation/walletpasses/building-a-pass) with media type `application/vnd.apple.pkpass` |
| `CERTTRUST_GOOGLE` | JSON containing a `url` for a [Google Wallet save link](https://developers.google.com/wallet/generic/use-cases/jwt) under `https://pay.google.com/gp/v/save/` |
| `CERTTRUST_OPENID4VCI` | JSON containing a `url` with an [OpenID4VCI](https://openid.net/specs/openid-4-verifiable-credential-issuance-1_0.html) credential offer or same-origin hosted issuance page |
| `CERTTRUST_OPENID4VP` | JSON containing a `url` with an [OpenID4VP](https://openid.net/specs/openid-4-verifiable-presentations-1_0.html) request or same-origin hosted verification page |

Append `_URL` and `_TOKEN` to each prefix. CertTrust sends a JSON POST with bearer authentication and a `service` value of `apple`, `google`, `openid4vci` or `openid4vp`. For wallet exports, a signed-in holder must approve an active reusable share. The request includes its `verificationUrl`. Treat the URL as confidential. Validate the issuer, signature, status, holder binding and disclosure before exporting. The configured adapter must handle signing, authorization, proof validation, status updates and platform credentials. The presentation gateway handles verifier challenges and displays its own result. CertTrust never treats opening an external URL as proof. Test against sandbox providers before enabling these options.

## GitHub Actions setup

The [checks](workflows/check.yml) and [encrypted backup](workflows/backup.yml) definitions are templates. They are inactive until an authorized repository maintainer places them in `.github/workflows/` using a GitHub connection with workflow permission. After activation, confirm a successful checks run before relying on CI. Backup jobs additionally require the configuration below.

## Delivery and monitoring

- Configure `RESEND_API_KEY` and `CERTTRUST_MAIL_FROM` with a verified sender to enable transactional issuance, revocation and unfamiliar-device notices. Delivery runs after the response. Failures are logged without recipient details. There is no persistent retry queue. Use a sandbox sender first.
- Device history shows visits to protected CertTrust routes. Browser and OS estimates can be inaccurate. Revoking a session denies its next protected request and does not sign the user out of other ThunderID applications. The unfamiliar-device alert lasts 24 hours.
- Server errors go to deployment logs. Optional `CERTTRUST_ERROR_WEBHOOK` receives the error name, digest and route template by HTTPS. Browser rendering failures log locally.
- Once installed, the GitHub checks workflow runs on pushes and pull requests. Vercel's Git integration deploys main independently. Use Node 24 for CI.

## Backups

The nightly GitHub Actions workflow is disabled by default. If the repository is public, the encrypted artifact is visible to repository readers. Review your data retention requirements before activating. Store a dedicated read-only direct PostgreSQL connection in `BACKUP_DATABASE_URL` and a unique, randomly generated encryption secret of at least 32 characters in `BACKUP_PASSWORD` as GitHub Actions secrets. Keep a second copy of the secret in a password manager. Set the repository variable `ENABLE_DB_BACKUPS` to `true` only after approving the storage destination. Run manually first. Archives expire after seven days.

Restore a downloaded archive into an empty isolated test database with the following pipeline. GPG prompts for the backup password.

```sh
gpg --decrypt backup.dump.gpg | pg_restore --exit-on-error --no-owner --no-acl --dbname="$RESTORE_DATABASE_URL"
```

Confirm certificate counts and verify a test record. Signing keys and provider configuration require independent recovery. OAuth state and outstanding passkey challenges are intentionally excluded.

## Native ThunderID profile wallet

The live profile flow uses the existing hosted ThunderID deployment. The optional gateway settings above are separate. For another deployment configure the following resources in ThunderID with your own organization and origin.

1. Create a public wallet application with template `wallet`, client ID `certtrust-profile-wallet`, authorization code grant, PKCE S256, no client secret and the exact redirect URI `<NEXT_PUBLIC_APP_URL>/credentials/callback`. Enable the appropriate person schema and sign-in flow.
2. Configure `certtrust-profile` as a `dc+sd-jwt` credential with VCT `urn:certtrust:profile:1`, validity 600 seconds, ES256 signing and given_name and family_name disclosures.
3. Set up the presentation definition `certtrust-first-name` with that VCT, mandatory claim `given_name` and trusted issuer enforcement. Pin the deployment’s ES256 signing certificate. Revisit the trust anchor on key rotation. Use the trust configuration supported by your ThunderID version.
4. The same account must complete both sign-ins. The server uses `THUNDERID_SESSION_SECRET` for a domain-separated transaction encryption key, `NEXT_PUBLIC_THUNDERID_BASE_URL` for the provider and the existing shared OAuth storage table for one-use state. Keep the site and issuer on HTTPS.
5. Confirm that certificate names match the intended public hostname before external wallet trials. The current integrated flow checks a signed request against the configured issuer JWKS and fixed response URI. The current verifier advertises localhost in its client identifier.

The walkthrough uses local synthetic English speech (Kokoro, af_heart), live product captures and a sample identity. The transcript and caption track sit alongside the video in public.
