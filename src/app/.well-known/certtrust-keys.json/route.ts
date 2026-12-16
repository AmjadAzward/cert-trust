import { NextResponse } from 'next/server';
import { getSigningKeyMaterial, publicKeyPemToJwk } from '@/lib/crypto';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { keyId, publicKeyPem } = getSigningKeyMaterial();
  const jwk = publicKeyPemToJwk(publicKeyPem, keyId);

  return NextResponse.json(
    { keys: [jwk] },
    {
      headers: {
        'Cache-Control': 'public, max-age=300',
      },
    },
  );
}
