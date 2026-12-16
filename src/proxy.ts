import { createRouteMatcher, thunderIDProxy } from '@thunderid/nextjs/server';
import { NextRequest } from 'next/server';

const isProtectedPage = createRouteMatcher(['/issuer(.*)', '/wallet(.*)']);

export default thunderIDProxy(async (thunderid, request: NextRequest) => {
  if (isProtectedPage(request)) {
    return thunderid.protectRoute();
  }
  return undefined;
});

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
