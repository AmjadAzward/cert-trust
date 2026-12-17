'use client';
import { T, usePreferences } from '@/components/Preferences';

import {
  AlertOctagon,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Globe,
  KeyRound,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { LABELS } from '@/lib/i18n';
import type { VerificationResult } from '@/lib/verifier';

interface Props {
  result: VerificationResult;
  rateLimited?: boolean;
  retryAfterSeconds?: number;
}

function base64UrlToUint8Array(input: string): Uint8Array<ArrayBuffer> {
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const bin = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function canonicalizeClient(value: unknown): string {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return JSON.stringify(value);
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((v) => (v === undefined ? 'null' : canonicalizeClient(v))).join(',')}]`;
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    return `{${keys
      .filter((k) => obj[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonicalizeClient(obj[k])}`)
      .join(',')}}`;
  }
  return '';
}

async function sha256HexClient(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function VerifyView({ result: initial, rateLimited, retryAfterSeconds }: Props) {
  const { token } = useParams<{ token: string }>();
  const [opened, setOpened] = useState<{ token: string; result: VerificationResult } | null>(null);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState(false);
  const result = opened?.token === token ? opened.result : initial;
  const { locale, setLocale } = usePreferences();
  const [showProof, setShowProof] = useState(false);
  const [browserCheckStatus, setBrowserCheckStatus] = useState<string | null>(null);
  const [checkingBrowser, setCheckingBrowser] = useState(false);

  const t = LABELS[locale];

  if (rateLimited) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-6 text-amber-950 space-y-2">
          <h1 className="text-xl font-bold">Rate Limit Exceeded (429)</h1>
          <p className="text-sm">
            Too many verification requests from your network. Please wait {retryAfterSeconds ?? 60}{' '}
            seconds and try again.
          </p>
        </div>
      </div>
    );
  }

  if (result.state === 'confirm') {
    return (
      <section className="access space-y-4">
        <h1 className="text-2xl font-bold">
          <T>{'One-time verification'}</T>
        </h1>
        <p>
          <T>
            {
              'Opening this certificate uses the link. Reloading or reopening it will not show the certificate again.'
            }
          </T>
        </p>
        <button
          disabled={pending}
          className="rounded-xl bg-brand-700 px-5 py-3 text-white"
          onClick={async () => {
            setPending(true);
            try {
              const res = await fetch('/api/verify/' + encodeURIComponent(token), {
                method: 'POST',
                headers: { 'X-CertTrust-Confirm': 'yes' },
              });
              if (!res.ok && res.status !== 404) throw new Error();
              setOpened({ token, result: await res.json() });
            } catch {
              setFailure(true);
            } finally {
              setPending(false);
            }
          }}
        >
          <T>{pending ? 'Opening…' : 'Open once'}</T>
        </button>
        {failure && (
          <p role="alert">Could not retrieve the result. The link may already have been used.</p>
        )}
      </section>
    );
  }
  const isGreen = result.state === 'valid';

  let bannerTitle = t.notFoundTitle;
  let bannerSubtitle = t.notFoundSubtitle;
  if (result.state === 'valid') {
    bannerTitle = t.verifiedTitle;
    bannerSubtitle = t.verifiedSubtitle;
  } else if (result.state === 'revoked') {
    bannerTitle = t.revokedTitle;
    bannerSubtitle = t.revokedSubtitle;
  } else if (result.state === 'invalid_signature') {
    bannerTitle = t.invalidTitle;
    bannerSubtitle = t.invalidSubtitle;
  } else if (result.state === 'expired') {
    bannerTitle = t.expiredTitle;
    bannerSubtitle = t.expiredSubtitle;
  }

  async function runBrowserEd25519Verify() {
    if (!result.proof) return;
    setCheckingBrowser(true);
    setBrowserCheckStatus(null);
    try {
      const jwksRes = await fetch('/.well-known/certtrust-keys.json');
      const jwks = (await jwksRes.json()) as {
        keys: Array<{ kid: string; kty: string; crv: string; x: string }>;
      };
      const key = jwks.keys.find((k) => k.kid === result.proof?.keyId);
      if (!key) {
        setBrowserCheckStatus(`FAIL: Key ID "${result.proof.keyId}" not found in JWKS.`);
        return;
      }

      const publicKey = await crypto.subtle.importKey(
        'jwk',
        { kty: 'OKP', crv: 'Ed25519', x: key.x },
        { name: 'Ed25519' },
        false,
        ['verify'],
      );

      const sigBytes = base64UrlToUint8Array(result.proof.signature);
      const payloadBytes = new TextEncoder().encode(result.proof.canonicalPayload);
      const sigOk = await crypto.subtle.verify('Ed25519', publicKey, sigBytes, payloadBytes);

      const envelope = JSON.parse(result.proof.canonicalPayload) as {
        fieldCommitments?: Record<string, string>;
      };

      let commitmentsOk = true;
      for (const [k, v] of Object.entries(result.disclosedFields ?? {})) {
        const salt = result.proof.disclosedSalts[k];
        const expected = envelope.fieldCommitments?.[k];
        const actual = await sha256HexClient(`${salt}:${k}:${canonicalizeClient(v)}`);
        if (!salt || !expected || actual !== expected) {
          commitmentsOk = false;
        }
      }

      if (sigOk && commitmentsOk) {
        setBrowserCheckStatus(
          `PASS: Browser WebCrypto verified Ed25519 signature (${key.kid}) and all disclosed field commitments.`,
        );
      } else {
        setBrowserCheckStatus('FAIL: Signature or field commitment mismatch.');
      }
    } catch (err) {
      setBrowserCheckStatus(
        `Browser WebCrypto Ed25519 check unavailable or failed: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    } finally {
      setCheckingBrowser(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 space-y-6">
      {/* Language Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          <T>{'CertTrust Public Verifier'}</T>
        </span>
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 text-xs">
          <Globe className="h-3.5 w-3.5 text-slate-500 ml-1.5" />
          {(['en', 'si', 'ta'] as const).map((loc) => (
            <button
              key={loc}
              type="button"
              onClick={() => setLocale(loc)}
              className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                locale === loc ? 'bg-brand-700 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {LABELS[loc].localeName}
            </button>
          ))}
        </div>
      </div>

      {/* Clear Green / Red Status Banner */}
      <div
        className={`rounded-2xl border-2 p-6 shadow-sm flex items-start gap-4 ${
          isGreen
            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
            : 'border-red-500 bg-red-50 text-red-950'
        }`}
      >
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
            isGreen ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
          }`}
        >
          {isGreen ? (
            <CheckCircle2 className="h-7 w-7" />
          ) : result.state === 'revoked' ? (
            <AlertOctagon className="h-7 w-7" />
          ) : (
            <XCircle className="h-7 w-7" />
          )}
        </div>
        <div className="space-y-1">
          <h1 className="text-xl md:text-2xl font-bold">{bannerTitle}</h1>
          <p className="text-sm opacity-90">{bannerSubtitle}</p>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-bold">What does this mean?</summary>
            {isGreen
              ? 'The signed data matches the issuer’s key and the shared details passed the checks. Confirm that the recipient is the person you expect.'
              : result.state === 'revoked'
                ? 'The issuer withdrew this certificate. Ask for a replacement.'
                : result.state === 'invalid_signature'
                  ? 'The signature or disclosed data did not match. Contact the issuer before relying on it.'
                  : 'This link cannot confirm the certificate now. Ask for a current link.'}
          </details>
          {result.state === 'revoked' && result.revocationReason && (
            <div className="mt-3 rounded-lg border border-red-300 bg-white/80 px-3 py-2 text-xs text-red-900">
              <span className="font-semibold">
                <T>{'Reason:'}</T>
              </span>{' '}
              {result.revocationReason}
              {result.revokedAt ? ` (Revoked ${new Date(result.revokedAt).toLocaleString()})` : ''}
            </div>
          )}
        </div>
      </div>

      {/* Certificate Details Card (when found) */}
      {result.certificateCode && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 pb-5">
            <div className="space-y-1">
              {result.category && (
                <span className="inline-block rounded-full bg-brand-50 border border-brand-200 px-2.5 py-0.5 text-xs font-semibold text-brand-800">
                  {t.categories[result.category]}
                </span>
              )}
              <h2 className="text-2xl font-bold text-slate-900">{result.title}</h2>
              {result.summary && <p className="text-sm text-slate-600">{result.summary}</p>}
            </div>
            <div className="text-left sm:text-right shrink-0">
              <div className="text-[11px] uppercase text-slate-500">{t.certificateCode}</div>
              <div className="font-mono text-sm font-bold text-slate-900">{result.certificateCode}</div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 text-sm">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
              <div className="text-xs text-slate-500">{t.issuedBy}</div>
              <div className="font-semibold text-slate-900 mt-0.5">{result.instituteName}</div>
              <div className="text-xs text-slate-600">{result.issuerName}</div>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
              <div className="text-xs text-slate-500">{t.recipient}</div>
              <div className="font-semibold text-slate-900 mt-0.5">{result.recipientName}</div>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
              <div className="text-xs text-slate-500">{t.issuedOn}</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {result.issuedAt ? new Date(result.issuedAt).toLocaleDateString() : '—'}
                {result.expiresAt && (
                  <p className="mt-2 text-xs">
                    <T>Expires</T> {new Date(result.expiresAt).toLocaleString()}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Disclosed Attributes */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">{t.disclosedAttributes}</h3>
            {result.disclosedFields && Object.keys(result.disclosedFields).length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {Object.entries(result.disclosedFields).map(([k, v]) => (
                  <div
                    key={k}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex items-center justify-between"
                  >
                    <span className="text-xs uppercase font-medium text-slate-500">{k}</span>
                    <span className="text-sm font-semibold text-slate-900">{String(v)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                <T>{'Only core certificate metadata was shared on this link.'}</T>
              </p>
            )}

            {(result.hiddenFieldCount ?? 0) > 0 && (
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <EyeOff className="h-4 w-4 text-slate-400 shrink-0" />
                <span>
                  {t.hiddenNotice} ({result.hiddenFieldCount} hidden field
                  {result.hiddenFieldCount === 1 ? '' : 's'})
                </span>
              </div>
            )}
          </div>

          {/* Cryptographic Proof Inspector */}
          {result.proof && (
            <div className="border-t border-slate-200 pt-4 space-y-3">
              <button
                type="button"
                onClick={() => setShowProof(!showProof)}
                className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-700 hover:text-brand-700 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="h-4 w-4 text-brand-700" />
                  {t.cryptoProof} ({result.proof.algorithm} / {result.proof.curve})
                </span>
                {showProof ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {showProof && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <span className="text-slate-500">
                        <T>{'Signature Verified:'}</T>
                      </span>{' '}
                      <span
                        className={`font-semibold ${
                          result.proof.signatureValid ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {String(result.proof.signatureValid)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">
                        <T>{'Field Commitments Verified:'}</T>
                      </span>{' '}
                      <span
                        className={`font-semibold ${
                          result.proof.commitmentsValid ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {String(result.proof.commitmentsValid)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">
                        <T>{'Signing Key ID:'}</T>
                      </span>{' '}
                      <span className="font-mono">{result.proof.keyId}</span>
                    </div>
                    <div>
                      <a
                        href="/.well-known/certtrust-keys.json"
                        target="_blank"
                        rel="noreferrer"
                        className="text-brand-700 font-semibold underline"
                      >
                        /.well-known/certtrust-keys.json
                      </a>
                    </div>
                  </div>

                  <div className="font-mono text-[11px] text-slate-600 break-all">
                    <div>SHA-256: {result.proof.payloadHash}</div>
                    <div className="mt-1">
                      <T>{'Signature:'}</T> {result.proof.signature}
                    </div>
                  </div>

                  <div className="pt-1 flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={checkingBrowser}
                      onClick={runBrowserEd25519Verify}
                      className="inline-flex items-center gap-1.5 self-start rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {checkingBrowser
                        ? 'Verifying in browser...'
                        : 'Verify Ed25519 Signature in Browser (WebCrypto)'}
                    </button>
                    {browserCheckStatus && (
                      <div
                        className={`rounded-lg px-3 py-2 font-mono text-[11px] ${
                          browserCheckStatus.startsWith('PASS')
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {browserCheckStatus}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
