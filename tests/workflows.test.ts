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

it('publishes only selected active links and removes them when disabled', async () => {
  const { saveProfile, publicPortfolio, portfolioChoices } = await import('@/lib/account');
  const institute = await getDefaultInstitute();
  const cert = await issueCertificateRecord({ ...example, institute, recipientUserId: 'holder2' });
  const user = { sub: 'holder2', email: example.recipientEmail };
  const owner = { holderUserId: user.sub, holderEmail: user.email };
  const options = { ...owner, certificateId: cert.id, disclosedFields: [], label: 'Public' };
  const share = await createCertificateShare(options);
  const once = await createCertificateShare({ ...options, singleUse: true });
  const profile = { display_name: 'Alex', bio: 'Designer', published: true, share_ids: [share!.id] };
  expect(await portfolioChoices(user)).toHaveLength(1);
  expect(await saveProfile({ ...user, sub: 'stranger' }, profile)).toBeNull();
  expect(await saveProfile(user, { ...profile, share_ids: [once!.id] })).toBeNull();
  const saved = await saveProfile(user, profile);
  const id = saved!.public_id!;
  const { rows } = await publicPortfolio(id);
  expect(rows).toHaveLength(1);
  expect(rows[0].share_token).toEqual(share!.share_token);
  expect(rows[0]).not.toHaveProperty('recipient_email');
  expect(rows[0]).not.toHaveProperty('fields');
  await saveProfile(user, { ...profile, published: false });
  expect((await publicPortfolio(id)).rows).toEqual([]);
  await saveProfile(user, profile);
  await setShareActiveStatus({ ...owner, shareId: share!.id, isActive: false });
  expect((await publicPortfolio(id)).rows).toEqual([]);
});

it('isolates notification access and read state for issuer, holder and strangers', async () => {
  const { notices, markRead } = await import('@/lib/account');
  const user = { sub: 'holder3', email: null };
  const cert = await issueCertificateRecord({
    ...example,
    institute: await getDefaultInstitute(),
    recipientUserId: user.sub,
    title: 'Photography',
  });
  const [event] = await notices(user);
  expect(event).toMatchObject({ title: cert.title, unread: true });
  expect(await notices({ sub: 'other', email: null })).toEqual([]);
  await markRead(user, [event.id]);
  expect((await notices(user))[0].unread).toBe(false);
  expect(
    (await notices({ sub: example.issuerUserId, email: null })).find((e) => e.id === event.id)?.unread,
  ).toBe(true);
});

it('keeps recipient data out of the LinkedIn handoff', async () => {
  const { linkedInUrl } = await import('@/lib/linkedin');
  const link = new URL(
    linkedInUrl(
      {
        title: 'Design & Art',
        certificate_code: 'X-01',
        issued_at: '2026-04-30T12:00:00Z',
        institute_name: 'Sample College',
        expires_at: null,
      },
      'token_abc',
      'https://example.org',
    ),
  );
  expect(link.hostname).toBe('www.linkedin.com');
  expect(link.searchParams.get('name')).toBe('Design & Art');
  expect(link.searchParams.get('issueMonth')).toBe('4');
  expect(link.searchParams.get('certUrl')).toBe('https://example.org/verify/token_abc');
  expect(link.searchParams.has('expirationMonth')).toBe(false);
});

it('binds the passkey check to both the user and the current access token', async () => {
  const { digest, passkeyFor } = await import('@/lib/passkeys');
  const user = {
    sub: 'holder-1',
    email: null,
    name: null,
    roles: [],
    groups: [],
    permissions: [],
    ouId: null,
    actorSub: null,
    accessToken: 'session-1',
  };
  expect((await passkeyFor(user)).locked).toBe(false);
  await withTransaction((db) =>
    db.query(
      'INSERT INTO account_passkeys (subject,credential,public_key,counter,recovery_hash,verified_session) VALUES ($1,$2,$3,0,$4,$5)',
      [user.sub, 'credential', 'key', digest('recovery'), digest(user.accessToken)],
    ),
  );
  expect((await passkeyFor(user)).locked).toBe(false);
  expect((await passkeyFor({ ...user, accessToken: 'session-2' })).locked).toBe(true);
  expect((await passkeyFor({ ...user, sub: 'holder-2' })).key).toBeUndefined();
});

it('isolates, expires and clears shared OAuth sign-in state', async () => {
  const {
    signinStorage: { sessionState: store },
  } = await import('@/lib/signinStorage');
  await store.setData('first', 'pending');
  await store.setData('second', 'expired', -1);
  expect(await store.getData('second')).toBe('{}');
  expect(await store.getData('first')).toBe('pending');
  await store.setData('first', 'updated');
  expect(await store.getData('first')).toBe('updated');
  await store.removeData('first');
  expect(await store.getData('first')).toBe('{}');
});

it('validates custom handles and constrains draggable elements', async () => {
  const { profileSchema } = await import('@/lib/account');
  const { designSchema, origins } = await import('@/lib/design');
  const profile = { display_name: 'Ada', published: false, bio: '', share_ids: [], handle: 'Ada-Lee' };
  expect(profileSchema.parse(profile).handle).toBe('ada-lee');
  expect(profileSchema.safeParse({ ...profile, handle: '../admin' }).success).toBe(false);
  expect(designSchema.safeParse({ ...standardDesign, positions: origins }).success).toBe(true);
  expect(
    designSchema.safeParse({ ...standardDesign, positions: { ...origins, title: { x: -2, y: 30 } } })
      .success,
  ).toBe(false);
});

it('scopes issuer activity and revocation to a mapped ThunderID organization', async () => {
  const { query } = await import('@/lib/db');
  const { listAuditEvents, revokeCertificate } = await import('@/lib/certificates');
  const primary = await getDefaultInstitute();
  await query("UPDATE institutes SET thunderid_ou_id='ou-first' WHERE id=$1", [primary.id]);
  await query(
    "INSERT INTO institutes(name,slug,thunderid_ou_id) VALUES ('Second','second','ou-second')",
  );
  try {
    const second = await getDefaultInstitute({ ouId: 'ou-second' });
    expect(second.name).toBe('Second');
    await expect(getDefaultInstitute({ ouId: null })).rejects.toThrow('No institution');
    const cert = await issueCertificateRecord({ ...example, institute: second });
    expect(
      await revokeCertificate({
        certificateId: cert.id,
        actorId: 'issuer',
        reason: 'test',
        instituteId: primary.id,
      }),
    ).toBeNull();
    expect((await listAuditEvents(50, primary.id)).some((e) => e.certificate_id === cert.id)).toBe(
      false,
    );
    expect((await listAuditEvents(50, second.id)).some((e) => e.certificate_id === cert.id)).toBe(true);
  } finally {
    await query("DELETE FROM institutes WHERE slug='second'");
    await query('UPDATE institutes SET thunderid_ou_id=NULL WHERE id=$1', [primary.id]);
  }
});

it('keeps a subject-bound certificate and its links private across matching emails', async () => {
  const cert = await issueCertificateRecord({
    ...example,
    institute: await getDefaultInstitute(),
    recipientUserId: 'right-holder',
  });
  const other = { holderUserId: 'different-holder', holderEmail: example.recipientEmail };
  const options = { certificateId: cert.id, label: 'Private', disclosedFields: [], ...other };
  expect(
    (await listHolderCertificates({ userId: other.holderUserId, email: other.holderEmail })).some(
      (c) => c.id === cert.id,
    ),
  ).toBe(false);
  expect(await createCertificateShare(options)).toBeNull();
  const share = await createCertificateShare({ ...options, holderUserId: 'right-holder' });
  expect(await setShareActiveStatus({ ...other, shareId: share!.id, isActive: false })).toBeNull();
  expect(
    await setShareActiveStatus({
      ...other,
      holderUserId: 'right-holder',
      shareId: share!.id,
      isActive: false,
    }),
  ).toBeTruthy();
});
