import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { closeDb, execSchemaSql, withTransaction } from '@/lib/db';
import {
  createTemplate,
  getDefaultInstitute,
  issueCertificateRecord,
  listIssuedCertificates,
  setShareActiveStatus,
  createCertificateShare,
  verifyPublicShareToken,
  listHolderCertificates,
} from '@/lib/certificates';
import { batchSchema, createShareSchema, aiDraftSchema } from '@/lib/validation';
import { standardDesign } from '@/lib/design';

let directory: string;
beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'certtrust-test-'));
  vi.stubEnv('DATABASE_URL', 'pglite://' + directory);
  const schema = await readFile('db/schema.sql', 'utf8');
  await execSchemaSql(schema);
  await execSchemaSql(schema);
}, 30000);
afterAll(async () => {
  await closeDb();
  vi.unstubAllEnvs();
  if (directory) await rm(directory, { recursive: true });
});

const example = {
  title: 'Geometry',
  issuerUserId: 'issuer',
  issuerName: 'Teacher',
  recipientName: 'Alex Lee',
  recipientEmail: 'alex@example.org',
  category: 'course_completion' as const,
  fields: { grade: 'A' },
  summary: 'Completed.',
};

it('does not spend a one-time link on preview and only one concurrent reader gets the record', async () => {
  const institute = await getDefaultInstitute();
  const template = await createTemplate({
    instituteId: institute.id,
    name: 'Academic',
    category: example.category,
    fieldsSchema: [],
    description: '',
    design: standardDesign,
    createdBy: 'teacher',
  });
  const cert = await issueCertificateRecord({ ...example, institute, templateId: template.id });
  const holder = { holderUserId: 'student', holderEmail: example.recipientEmail };
  const share = await createCertificateShare({
    ...holder,
    certificateId: cert.id,
    disclosedFields: [],
    label: 'Once',
    singleUse: true,
  });
  const token = share!.share_token;
  expect(await verifyPublicShareToken(token)).toEqual({ state: 'confirm' });
  const results = await Promise.all([1, 2].map(() => verifyPublicShareToken(token, { consume: true })));
  expect(results.map((r) => r.state).sort()).toEqual(['not_found', 'valid']);
  expect(results.find((r) => r.state === 'valid')?.disclosedFields).toEqual({});
  expect(await setShareActiveStatus({ ...holder, shareId: share!.id, isActive: true })).toBeNull();
  const wallet = await listHolderCertificates({ userId: 'student', email: example.recipientEmail });
  expect(wallet[0]).toMatchObject({
    design: standardDesign,
    shares: [{ is_active: false, recent_views: [expect.anything()] }],
  });
  expect(await listHolderCertificates({ userId: 'someone-else' })).toEqual([]);
});

it('rolls back an entire batch if a row fails', async () => {
  const institute = await getDefaultInstitute();
  const before = await listIssuedCertificates();
  await expect(
    withTransaction(async (tx) => {
      for (const code of ['duplicate', 'duplicate'])
        await issueCertificateRecord({ ...example, certificateCode: code, institute }, tx);
    }),
  ).rejects.toThrow();
  expect(await listIssuedCertificates()).toHaveLength(before.length);
});

it('rejects expired links, duplicate CSV recipients and oversized batches', () => {
  expect(
    createShareSchema.safeParse({
      certificateId: crypto.randomUUID(),
      disclosedFields: [],
      expiresAt: '2000-01-01T00:00:00Z',
    }).success,
  ).toBe(false);
  expect(batchSchema.safeParse([example, example]).success).toBe(false);
  expect(batchSchema.safeParse([example]).success).toBe(true);
  expect(
    batchSchema.safeParse(Array.from({ length: 201 }, (_, i) => ({ ...example, title: 'Title ' + i })))
      .success,
  ).toBe(false);
});
it('defaults to local drafts', () => expect(aiDraftSchema.parse(example).cloud).toBe(false));
