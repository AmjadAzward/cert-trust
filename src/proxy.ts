import { thunderIDProxy } from '@thunderid/nextjs/server';
// Workspace pages render their own signed-out state. API handlers verify each session.
export default thunderIDProxy(async () => undefined);

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
