import { NextRequest, NextResponse } from 'next/server';
import { canManageTemplates, getAuthenticatedSession } from '@/lib/auth';
import { createTemplate, getDefaultInstitute, listTemplates } from '@/lib/certificates';
import { createTemplateSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  if (!canManageTemplates(session)) {
    return NextResponse.json({ error: 'Forbidden: issuer permissions required' }, { status: 403 });
  }

  const institute = await getDefaultInstitute(session);
  const templates = await listTemplates(institute.id);
  return NextResponse.json({ institute, templates });
}

export async function POST(request: NextRequest) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  if (!canManageTemplates(session)) {
    return NextResponse.json(
      { error: 'Forbidden: certtrust:templates:manage required' },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = createTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const institute = await getDefaultInstitute(session);
  try {
    const template = await createTemplate({
      instituteId: institute.id,
      name: parsed.data.name,
      category: parsed.data.category,
      description: parsed.data.description,
      fieldsSchema: parsed.data.fieldsSchema,
      design: parsed.data.design,
      createdBy: session.sub,
    });
    return NextResponse.json({ template }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create template';
    const isDuplicate = message.includes('unique') || message.includes('duplicate');
    return NextResponse.json(
      { error: isDuplicate ? 'A template with this name already exists' : message },
      { status: isDuplicate ? 409 : 500 },
    );
  }
}
