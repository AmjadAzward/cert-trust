import { queueMail } from './mail';
import { headers } from 'next/headers';
import { query } from './db';
import { digest } from './passkeys';
export async function trackSession(subject: string, session: string, email: string | null) {
  const agent = (await headers()).get('user-agent') || '';
  const device =
    (agent.match(/Edg|Firefox|Chrome|Safari/i)?.[0] || 'Browser') +
    ' · ' +
    (agent.match(/Android|iPhone|iPad|Windows|Macintosh|Linux/i)?.[0] || 'Unknown OS');
  const {
    rows: [row],
  } = await query(
    `INSERT INTO workspace_sessions(subject,fingerprint,device,unfamiliar)
 SELECT $1,$2,$3,EXISTS(SELECT 1 FROM workspace_sessions WHERE subject=$1)
 AND NOT EXISTS(SELECT 1 FROM workspace_sessions WHERE subject=$1 AND device=$3 AND revoked IS NULL)
 ON CONFLICT(fingerprint) DO UPDATE SET seen=now() WHERE workspace_sessions.revoked IS NULL AND workspace_sessions.subject=$1 RETURNING id,unfamiliar,(xmax=0) AS fresh`,
    [subject, digest(JSON.stringify([subject, session])), device],
  );
  if (row?.fresh && row.unfamiliar) queueMail(email, 'device', row.id);
  return row?.id as string | undefined;
}
