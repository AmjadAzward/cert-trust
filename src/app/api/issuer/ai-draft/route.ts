import { NextRequest, NextResponse } from 'next/server';
import { canUseAiDraftHelper, getAuthenticatedSession } from '@/lib/auth';
import { recordAiDraftAudit } from '@/lib/certificates';
import { aiDraftSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

function buildDeterministicDraft(input: {
  category: 'course_completion' | 'results' | 'club_role';
  title: string;
  recipientName?: string;
  fields?: Record<string, unknown>;
}): string {
  const recipient = input.recipientName || 'the recipient';
  const details = Object.entries(input.fields ?? {})
    .slice(0, 4)
    .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${String(v)}`)
    .join(', ');

  const suffix = details ? ` (${details})` : '';

  switch (input.category) {
    case 'course_completion':
      return `Awarded to ${recipient} in recognition of successfully completing all coursework, practical assessments, and capstone requirements for "${input.title}"${suffix}.`;
    case 'results':
      return `Official academic achievement record certifying the verified examination results of ${recipient} for "${input.title}"${suffix}.`;
    case 'club_role':
      return `Presented to ${recipient} in appreciation of dedicated leadership, service, and organizational contributions in "${input.title}"${suffix}.`;
  }
}

/**
 * Draft-only AI certificate wording helper.
 * Can be called by an issuer OR a ThunderID AI Agent holding ONLY `certtrust:drafts:create`
 * (never `certtrust:certificates:issue`).
 */
export async function POST(request: NextRequest) {
  const session = await getAuthenticatedSession();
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

  let draft = buildDeterministicDraft(parsed.data);
  let source: 'openai' | 'template' = 'template';

  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (openAiKey) {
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
              content: JSON.stringify(parsed.data),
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
    actorId: session.actorSub || session.sub,
    actorEmail: session.email,
    actorRole: session.actorSub ? 'agent_delegated' : 'issuer',
    title: parsed.data.title,
    category: parsed.data.category,
  }).catch(() => undefined);

  return NextResponse.json({
    draft,
    source,
    draftOnly: true,
    note: 'AI helper can draft wording only; issuance requires human issuer authorization.',
  });
}
