export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { signinStorage } = await import('./lib/signinStorage');
    Reflect.set(globalThis, Symbol.for('certtrust.oauth'), signinStorage);
  }
}

import type { Instrumentation } from 'next';
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  const report = {
    name: error instanceof Error ? error.name : 'Unknown',
    digest: error instanceof Error && 'digest' in error ? String(error.digest).slice(0, 40) : undefined,
    route: context.routePath,
    type: context.routeType,
  };
  console.error('CertTrust request failed', report);
  const url = process.env.CERTTRUST_ERROR_WEBHOOK;
  if (url?.startsWith('https://'))
    await fetch(url, {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(report),
      signal: AbortSignal.timeout(2500),
    }).catch(() => undefined);
};
