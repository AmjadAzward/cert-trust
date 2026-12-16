import fs from 'node:fs/promises';
import path from 'node:path';
import { closeDb, execSchemaSql } from '../src/lib/db';

async function main() {
  const schemaPath = path.resolve(process.cwd(), 'db/schema.sql');
  const sql = await fs.readFile(schemaPath, 'utf8');
  try {
    await execSchemaSql(sql);
    console.log('[certtrust] Database schema migrated successfully.');
  } finally {
    await closeDb();
  }
}

main().catch((err) => {
  console.error('[certtrust] Migration failed:', err);
  process.exit(1);
});
