import { z } from 'zod';
import { getAuthenticatedSession } from '@/lib/auth';
import {
  getProfile,
  markRead,
  notices,
  portfolioChoices,
  profileSchema,
  saveProfile,
} from '@/lib/account';

export async function GET() {
  const user = await getAuthenticatedSession();
  if (!user) return new Response(null, { status: 401 });
  const [profile, events, choices] = await Promise.all([
    getProfile(user.sub),
    notices(user),
    portfolioChoices(user),
  ]);
  return Response.json(
    {
      profile: profile ?? { display_name: user.name || '', bio: '', published: false, share_ids: [] },
      events,
      choices,
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}

export async function PATCH(request: Request) {
  const user = await getAuthenticatedSession();
  if (!user) return new Response(null, { status: 401 });
  const input = await request.json().catch(() => null);
  const read = z.object({ read: z.array(z.string().uuid()).max(50) }).safeParse(input);
  if (read.success) {
    await markRead(user, read.data.read);
    return new Response(null, { status: 204 });
  }
  const profile = profileSchema.safeParse(input);
  if (!profile.success)
    return Response.json({ error: 'Check your name, bio and selections.' }, { status: 400 });
  const saved = await saveProfile(user, profile.data).catch((error) => {
    if (error.code === '23505') return false;
    throw error;
  });
  if (saved === false) return Response.json({ error: 'Portfolio URL already taken.' }, { status: 409 });
  if (!saved)
    return Response.json(
      { error: 'Select one active reusable link per certificate and try again.' },
      { status: 409 },
    );
  return Response.json(saved);
}
