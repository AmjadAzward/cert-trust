'use client';
import { useEffect, useState } from 'react';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { firstName, present } from '@/lib/credential';
async function post(action: string, data: object = {}) {
  const r = await fetch('/credentials/callback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...data }),
  });
  if (!r.ok) throw Error();
  return r.json();
}
export function ProfileWallet({ step }: { step?: string }) {
  const [wallet, store] = useState<{ vc: string; key: CryptoKey }>();
  const [verified, show] = useState('');
  const [failed, fail] = useState(step === 'failed');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    function clear() {
      store(undefined);
      show('');
      fail(true);
    }
    window.addEventListener('pagehide', clear);
    return () => window.removeEventListener('pagehide', clear);
  }, []);
  const ready = step === 'ready' && !failed;
  async function advance() {
    setBusy(true);
    try {
      if (failed || !ready) {
        location.assign((await post('authorize')).url);
        return;
      }
      if (!wallet) {
        const { privateKey, publicKey } = await generateKeyPair('ES256', { extractable: false });
        const { issuer, nonce } = await post('nonce');
        const proof = await new SignJWT({ nonce })
          .setIssuedAt()
          .setAudience(issuer)
          .setProtectedHeader({
            alg: 'ES256',
            typ: 'openid4vci-proof+jwt',
            jwk: await exportJWK(publicKey),
          })
          .sign(privateKey);
        const { credential } = await post('collect', { proof });
        store({ vc: credential, key: privateKey });
      } else {
        const request = await post('request');
        const response = await present(wallet.vc, wallet.key, request);
        const { name } = await post('present', { response });
        if (name !== firstName(wallet.vc).value) throw Error();
        show(name);
      }
    } catch {
      fail(true);
      store(undefined);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="rounded-3xl p-7 bg-linear-to-br from-indigo-950 to-violet-700 text-white space-y-5">
      <p className="text-xs tracking-widest uppercase">
        {verified ? '03 · Verified' : wallet ? '02 · OpenID4VP' : '01 · OpenID4VCI'}
      </p>
      <h2 className="text-2xl font-bold" aria-live="polite">
        {verified
          ? 'Verified first name · ' + verified
          : wallet
            ? 'First name · ' + firstName(wallet.vc).value
            : ready
              ? 'Ready to collect'
              : 'Account profile'}
      </h2>
      <p>
        {verified
          ? 'ThunderID accepted your encrypted presentation. CertTrust checked its signed result for this transaction.'
          : wallet
            ? 'Your family name stays hidden. The presentation also contains a signed subject identifier and public key.'
            : ready
              ? 'Create a key in this browser and collect a signed SD-JWT credential.'
              : 'Authorize the profile wallet to request your given and family names.'}
      </p>
      {failed && (
        <p role="alert">
          The exchange failed or expired. Confirm your profile details and restart with the same account.
        </p>
      )}
      {!verified && (
        <button
          disabled={busy}
          onClick={advance}
          className="rounded-full font-bold px-5 py-3 border border-white hover:bg-white/15"
        >
          {busy
            ? 'Working…'
            : wallet
              ? 'Present first name'
              : ready
                ? 'Collect credential'
                : 'Authorize with ThunderID'}
        </button>
      )}
      {wallet && (
        <a className="block underline text-sm" href="/credentials">
          Clear credential
        </a>
      )}
    </section>
  );
}
