import { calculateJwkThumbprint, createRemoteJWKSet, importJWK, jwtVerify, type JWK } from 'jose';
import { definition, firstName, handle, hash64, profileType, type Presentation } from './credential';
import { z } from 'zod';
export const issuer = (process.env.NEXT_PUBLIC_THUNDERID_BASE_URL || 'https://localhost:8090').replace(
  /\/+$/,
  '',
);
export const jwks = createRemoteJWKSet(new URL(issuer + '/oauth2/jwks'));
export async function provider(path: string, options: RequestInit = {}) {
  const response = await fetch(issuer + path, {
    ...options,
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok)
    throw Error(
      'Provider request failed: ' +
        path.split('?')[0].split('/').slice(0, 3).join('/') +
        ' ' +
        response.status,
    );
  return response;
}
const ec = z.object({ kty: z.literal('EC'), crv: z.literal('P-256'), x: z.string(), y: z.string() });
export async function collect(token: string, proof: string) {
  const result = await provider('/openid4vci/credential', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      credential_configuration_id: handle,
      proof: { proof_type: 'jwt', jwt: proof },
    }),
  });
  const vc: string = (await result.json()).credentials[0].credential;
  const { payload } = await jwtVerify(vc.split('~')[0], jwks, {
    issuer,
    typ: 'dc+sd-jwt',
    algorithms: ['ES256'],
    requiredClaims: ['exp'],
  });
  const key = ec.parse((payload.cnf as { jwk: JWK }).jwk);
  const binding = await jwtVerify(proof, await importJWK(key, 'ES256'), {
    audience: issuer,
    typ: 'openid4vci-proof+jwt',
    algorithms: ['ES256'],
    maxTokenAge: '2m',
  });
  if (
    payload.vct !== profileType ||
    !Array.isArray(payload._sd) ||
    !payload._sd.includes(await hash64(firstName(vc).disclosure)) ||
    typeof firstName(vc).value !== 'string' ||
    !binding.protectedHeader.jwk ||
    (await calculateJwkThumbprint(key)) !== (await calculateJwkThumbprint(binding.protectedHeader.jwk))
  )
    throw Error('Invalid credential');
  return vc;
}
export async function initiate(): Promise<Presentation> {
  const txn = await (
    await provider('/openid4vp/initiate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ definition_id: definition }),
    })
  ).json();
  const state = z
    .string()
    .regex(/^[\w-]{20,128}$/)
    .parse(txn.txn_id);
  const signed = await (await provider('/openid4vp/request?state=' + state)).text();
  // ThunderID signs request objects with its ES256 signing certificate, without a kid.
  const { payload } = await jwtVerify(signed, jwks, {
    algorithms: ['ES256'],
    typ: 'oauth-authz-req+jwt',
    requiredClaims: ['exp', 'iat'],
  });
  const data = z
    .object({
      state: z.literal(state),
      client_id: z.string().min(1),
      nonce: z.string().min(1),
      response_uri: z.literal(issuer + '/openid4vp/response?state=' + state),
      response_mode: z.literal('direct_post.jwt'),
      response_type: z.literal('vp_token'),
      client_metadata: z.object({ jwks: z.object({ keys: z.array(ec).length(1) }) }),
      dcql_query: z.object({
        credentials: z.tuple([
          z.object({
            id: z.literal(definition),
            format: z.literal('dc+sd-jwt'),
            meta: z.object({ vct_values: z.tuple([z.literal(profileType)]) }),
            claims: z.tuple([z.object({ path: z.tuple([z.literal('given_name')]) })]),
          }),
        ]),
      }),
    })
    .parse(payload);
  return {
    state,
    client: data.client_id,
    nonce: data.nonce,
    encryptionKey: data.client_metadata.jwks.keys[0],
  };
}
export async function verifyPresentation(request: Presentation, response: string) {
  await provider('/openid4vp/response?state=' + request.state, {
    method: 'POST',
    body: new URLSearchParams({ response }),
  });
  const result = await (await provider('/openid4vp/status/' + request.state)).json();
  if (result.status !== 'COMPLETED') throw Error('Presentation not verified');
  const { payload } = await jwtVerify(result.result_token, jwks, {
    issuer,
    audience: issuer,
    algorithms: ['RS256', 'ES256'],
    requiredClaims: ['exp'],
  });
  const verified = z
    .object({
      txn: z.literal(request.state),
      definition_id: z.literal(definition),
      verified_claims: z.object({ given_name: z.string().min(1) }),
    })
    .parse(payload);
  return verified.verified_claims.given_name;
}
