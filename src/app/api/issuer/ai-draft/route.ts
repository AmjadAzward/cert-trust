import { draftAudience, draftIdentity } from '@/lib/draftAgent';
import { NextRequest, NextResponse } from 'next/server';
import {
  canUseAiDraftHelper,
  getAuthenticatedSession,
  verifyThunderIdAccessToken,
  PERMISSIONS,
} from '@/lib/auth';
import { getDefaultInstitute, recordAiDraftAudit } from '@/lib/certificates';
import { aiDraftSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

function buildDeterministicDraft(input: {
  category: 'course_completion' | 'results' | 'club_role';
  title: string;
  recipientName?: string;
}): string {
  const recipient = input.recipientName || 'the recipient';
  switch (input.category) {
    case 'course_completion':
      return `Awarded to ${recipient} in recognition of successfully completing the requirements for "${input.title}".`;
    case 'results':
      return `Official academic achievement record certifying the verified examination results of ${recipient} for "${input.title}".`;
    case 'club_role':
      return `Presented to ${recipient} in appreciation of dedicated leadership, service, and organizational contributions in "${input.title}".`;
  }
}

/**
 * Draft-only AI certificate wording helper.
 * Can be called by an issuer OR a ThunderID AI Agent holding ONLY `certtrust:drafts:create`
 * (never `certtrust:certificates:issue`).
 */
export async function POST(request: NextRequest) {
  const bearer = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  const audience = draftAudience();
  const session = bearer
    ? audience
      ? await verifyThunderIdAccessToken(bearer, { expectedAudience: audience }).catch(() => null)
      : null
    : await getAuthenticatedSession();
  if (bearer && session && !session.permissions.includes(PERMISSIONS.DRAFTS_CREATE)) {
    return NextResponse.json({ error: 'Explicit draft scope required' }, { status: 403 });
  }
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  if (!canUseAiDraftHelper(session)) {
    return NextResponse.json(
      { error: 'Forbidden: certtrust:drafts:create permission required' },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = aiDraftSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  // Summaries are public, so never interpolate selectively disclosed fields.
  const agent = bearer ? session : await draftIdentity().catch(() => false as const);
  if (agent === false)
    return NextResponse.json({ error: 'Draft assistant authentication failed.' }, { status: 503 });
  const { language, title, recipientName } = parsed.data;
  let draft =
    language === 'si'
      ? `${recipientName || 'ලාභියා'} සඳහා “${title}” පිළිබඳ මෙම සහතිකය පිරිනමනු ලැබේ.`
      : language === 'ta'
        ? `“${title}” என்பதற்காக ${recipientName || 'பெறுநர்'} அவர்களுக்கு இச்சான்றிதழ் வழங்கப்படுகிறது.`
        : buildDeterministicDraft(parsed.data);
  let source: 'openai' | 'template' = 'template';

  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (language === 'en' && openAiKey && parsed.data.cloud && !bearer && !session.actorSub) {
    try {
      const model = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          max_tokens: 140,
          messages: [
            {
              role: 'system',
              content:
                'You write concise, formal 1-2 sentence certificate citation wording for a Sri Lankan academic institute. Return plain text only.',
            },
            {
              role: 'user',
              content: JSON.stringify({ title: parsed.data.title, category: parsed.data.category }),
            },
          ],
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = json.choices?.[0]?.message?.content?.trim();
        if (content) {
          draft = content;
          source = 'openai';
        }
      }
    } catch {
      // Fall back to deterministic template wording when offline or timed out
    }
  }

  await recordAiDraftAudit({
    instituteId: bearer ? undefined : (await getDefaultInstitute(session)).id,
    source,
    actorId: agent?.sub || session.actorSub || session.sub,
    actorEmail: session.email,
    actorRole: session.actorSub ? 'agent_delegated' : agent ? 'agent' : 'issuer',
    title: parsed.data.title,
    category: parsed.data.category,
  }).catch(() => undefined);

  return NextResponse.json({
    draft,
    source,
    draftOnly: true,
    note:
      source === 'openai' ? 'Cloud draft ready for review.' : 'Local template draft ready for review.',
  });
}
