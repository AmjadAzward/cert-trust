import { generateEd25519KeyPair, publicKeyPemToJwk } from '../src/lib/crypto';

const keyId = process.env.CERTTRUST_SIGNING_KEY_ID || 'certtrust-ed25519-2026-01';
const pair = generateEd25519KeyPair();
const jwk = publicKeyPemToJwk(pair.publicKeyPem, keyId);

console.log('# Add these lines to your .env (keep CERTTRUST_SIGNING_PRIVATE_KEY secret!)');
console.log(`CERTTRUST_SIGNING_KEY_ID=${keyId}`);
console.log(`CERTTRUST_SIGNING_PRIVATE_KEY=${pair.privateKeyBase64}`);
console.log(`CERTTRUST_SIGNING_PUBLIC_KEY=${pair.publicKeyBase64}`);
console.log('');
console.log('# Public JWK preview:');
console.log(JSON.stringify(jwk, null, 2));
