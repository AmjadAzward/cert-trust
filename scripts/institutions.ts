import { z } from 'zod';
import { closeDb, withTransaction } from '../src/lib/db';

// Map all existing institutions atomically before enabling another organization.
async function configure() {
  const rows = z
    .array(
      z.object({
        slug: z.string().regex(/^[a-z0-9-]{2,80}$/),
        name: z.string().trim().min(2).max(150),
        ouId: z.string().trim().min(1).max(255),
      }),
    )
    .min(1)
    .parse(JSON.parse(process.env.CERTTRUST_INSTITUTIONS || '[]'));
  if (new Set(rows.map((r) => r.slug)).size !== rows.length) throw Error('Duplicate slug');
  await withTransaction(async (db) => {
    for (const row of rows) {
      const saved = await db.query(
        `INSERT INTO institutes(slug,name,thunderid_ou_id) VALUES ($1,$2,$3)
        ON CONFLICT(slug) DO UPDATE SET thunderid_ou_id=excluded.thunderid_ou_id
        WHERE institutes.name=excluded.name AND (institutes.thunderid_ou_id IS NULL OR institutes.thunderid_ou_id=excluded.thunderid_ou_id) RETURNING id`,
        [row.slug, row.name, row.ouId],
      );
      if (!saved.rows.length) throw Error('Cannot change an existing name or reassign an institution');
    }
    if ((await db.query('SELECT id FROM institutes WHERE thunderid_ou_id IS NULL')).rows.length)
      throw Error('Include all unmapped institutions');
  });
}
configure().finally(closeDb);
