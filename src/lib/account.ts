import { z } from 'zod';
import { query } from './db';

export const profileSchema = z.object({
  handle: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9_-]{2,29}$/)
    .nullish(),
  display_name: z.string().trim().min(1).max(80),
  bio: z.string().trim().max(280),
  published: z.boolean(),
  share_ids: z.array(z.string().uuid()).max(30),
});

export type Profile = z.infer<typeof profileSchema> & { public_id?: string };
export interface Notice {
  id: string;
  event_type: string;
  title: string;
  created_at: string;
  unread: boolean;
}
interface Owner {
  sub: string;
  email: string | null;
}
export interface Showcase {
  id: string;
  title: string;
  institute_name: string;
  label: string;
  disclosed_fields: string[];
  recipient_name: string;
  share_token: string;
  certificate_code: string;
  issued_at: string;
}

export async function getProfile(user: string) {
  return (
    await query<Profile>(
      'SELECT public_id, handle, display_name, bio, published, share_ids FROM account_profiles WHERE user_id = $1',
      [user],
    )
  ).rows[0];
}

// Check availability at read time as well as publication time. No public link can consume a one-time share.
const eligible = `s.is_active AND NOT s.single_use AND s.consumed_at IS NULL
  AND (s.expires_at IS NULL OR s.expires_at > now())
  AND c.status = 'valid' AND (c.expires_at IS NULL OR c.expires_at > now())`;

export async function portfolioChoices(user: Owner) {
  return (
    await query<Showcase>(
      `SELECT s.id,s.label,s.disclosed_fields,s.share_token,c.title,
    c.certificate_code,c.recipient_name,c.issued_at,i.name AS institute_name
    FROM certificate_shares s JOIN certificates c ON c.id=s.certificate_id
    JOIN institutes i ON i.id=c.institute_id
    WHERE s.holder_user_id=$1 AND (c.recipient_user_id=$1 OR
      (c.recipient_user_id IS NULL AND lower(c.recipient_email)=lower($2::text)))
    AND ${eligible} ORDER BY s.created_at DESC`,
      [user.sub, user.email],
    )
  ).rows;
}

export async function saveProfile(user: Owner, profile: Profile) {
  const choices = await portfolioChoices(user);
  const selected = new Set(profile.share_ids);
  const matches = choices.filter((row) => selected.has(row.id));
  if (
    selected.size !== profile.share_ids.length ||
    matches.length !== selected.size ||
    (profile.published && !selected.size) ||
    new Set(matches.map((r) => r.certificate_code)).size !== matches.length
  )
    return null;
  const result = await query<Profile>(
    `INSERT INTO account_profiles(user_id,display_name,bio,published,share_ids,handle)
    VALUES ($1,$2,$3,$4,$5::uuid[],$6) ON CONFLICT(user_id) DO UPDATE SET
    display_name=excluded.display_name,bio=excluded.bio,published=excluded.published,share_ids=excluded.share_ids,handle=excluded.handle
    RETURNING public_id,handle,display_name,bio,published,share_ids`,
    [
      user.sub,
      profile.display_name,
      profile.bio,
      profile.published,
      profile.share_ids,
      profile.handle ?? null,
    ],
  );
  return result.rows[0];
}

export function publicPortfolio(id: string) {
  return query<
    Pick<Profile, 'display_name' | 'bio'> &
      Pick<Showcase, 'title' | 'institute_name' | 'issued_at' | 'share_token'>
  >(
    `SELECT p.display_name,p.bio,c.title,i.name AS institute_name,c.issued_at,s.share_token
     FROM account_profiles p JOIN certificate_shares s ON s.id=ANY(p.share_ids) AND s.holder_user_id=p.user_id
     JOIN certificates c ON c.id=s.certificate_id
     JOIN institutes i ON i.id=c.institute_id
     WHERE p.public_id=$1 AND p.published AND ${eligible} ORDER BY c.issued_at DESC`,
    [id],
  );
}

export async function notices(user: Owner) {
  return (
    await query<Notice>(
      `SELECT a.id,a.event_type,a.created_at,c.title,(r.event_id IS NULL) AS unread
    FROM audit_events a JOIN certificates c ON c.id=a.certificate_id
    LEFT JOIN notification_reads r ON r.event_id=a.id AND r.user_id=$1
    WHERE (c.recipient_user_id=$1 OR (c.recipient_user_id IS NULL AND lower(c.recipient_email)=lower($2::text))
      OR (c.issuer_user_id=$1 AND a.event_type IN ('issued','revoked')))
    AND a.event_type IN ('issued','revoked','verified_view','shared','share_revoked')
    AND (a.event_type<>'verified_view' OR a.metadata->>'state' IN ('valid','revoked','invalid_signature'))
    ORDER BY a.created_at DESC LIMIT 50`,
      [user.sub, user.email],
    )
  ).rows;
}

export async function markRead(user: Owner, ids: string[]) {
  const allowed = (await notices(user))
    .filter((event) => ids.includes(event.id))
    .map((event) => event.id);
  await query(
    'INSERT INTO notification_reads(user_id,event_id) SELECT $1,unnest($2::uuid[]) ON CONFLICT DO NOTHING',
    [user.sub, allowed],
  );
}
