import { draftIdentity } from '@/lib/draftAgent';
import {
  canUseAiDraftHelper,
  canRevokeCertificates,
  isIssuerSession,
  canManageTemplates,
} from '@/lib/rbac';
import { checkRateLimit } from '@/lib/rateLimit';

export async function POST(req: Request) {
  if (
    req.headers.get('origin') !== new URL(process.env.NEXT_PUBLIC_APP_URL!).origin ||
    !checkRateLimit('agent-preview', 30).allowed
  )
    return new Response(null, { status: 403 });
  try {
    const agent = await draftIdentity();
    if (agent)
      return Response.json({
        Draft: canUseAiDraftHelper(agent),
        Issue: isIssuerSession(agent),
        Revoke: canRevokeCertificates(agent),
        Templates: canManageTemplates(agent),
      });
  } catch {}
  return new Response(null, { status: 503 });
}
