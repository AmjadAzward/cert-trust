import crypto from 'node:crypto';
import {
  SignedCertificateEnvelope,
  createFieldCommitments,
  generateShareToken,
  getSigningKeyMaterial,
  hashSha256,
  signCertificateEnvelope,
} from './crypto';
import type { Design } from './design';
import { query, withTransaction, type DbClient } from './db';
import { VerifiableShareInput, VerificationResult, evaluateShareVerification } from './verifier';

export interface InstituteRow {
  thunderid_ou_id?: string;
  id: string;
  name: string;
  slug: string;
  country: string;
  website: string | null;
}

export interface TemplateFieldDef {
  key: string;
  label: string;
  type: 'text' | 'number' | 'date';
  required: boolean;
  defaultSensitive: boolean;
}

export interface TemplateRow {
  id: string;
  institute_id: string;
  name: string;
  category: 'course_completion' | 'results' | 'club_role';
  description: string;
  fields_schema: TemplateFieldDef[];
  created_by: string;
  created_at: string;
}

export interface CertificateRow {
  id: string;
  certificate_code: string;
  institute_id: string;
  institute_name?: string;
  template_id: string | null;
  title: string;
  category: 'course_completion' | 'results' | 'club_role';
  summary: string;
  issuer_user_id: string;
  issuer_name: string;
  recipient_email: string;
  recipient_name: string;
  recipient_user_id: string | null;
  fields: Record<string, unknown>;
  field_salts: Record<string, string>;
  issued_at: string;
  expires_at: string | null;
  canonical_payload: string;
  payload_hash: string;
  signature: string;
  signing_key_id: string;
  status: 'valid' | 'revoked';
  revoked_at: string | null;
  revocation_reason: string | null;
  revoked_by: string | null;
  created_at: string;
}

export interface ShareRow {
  id: string;
  certificate_id: string;
  share_token: string;
  holder_user_id: string;
  holder_email: string;
  label: string;
  disclosed_fields: string[];
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

export interface AuditEventRow {
  id: string;
  certificate_id: string | null;
  certificate_code?: string | null;
  certificate_title?: string | null;
  share_id: string | null;
  event_type: 'issued' | 'shared' | 'share_revoked' | 'verified_view' | 'revoked' | 'ai_draft_created';
  actor_id: string;
  actor_role: string;
  actor_email: string | null;
  metadata: Record<string, unknown>;
  ip_hash: string | null;
  created_at: string;
}

export async function getDefaultInstitute(user?: { ouId: string | null }): Promise<InstituteRow> {
  if (user) {
    const { rows } = await query<InstituteRow>(
      'SELECT id,name,slug,country,website,thunderid_ou_id FROM institutes',
    );
    if (rows.length > 1 || rows[0]?.thunderid_ou_id) {
      const match = user.ouId && rows.find((row) => row.thunderid_ou_id === user.ouId);
      if (!match) throw new Error('No institution assigned to this ThunderID organization');
      return match;
    }
    if (rows[0]) return rows[0];
  }
  const existing = await query<InstituteRow>(
    'SELECT id, name, slug, country, website FROM institutes ORDER BY created_at ASC LIMIT 1',
  );
  if (existing.rows[0]) {
    return existing.rows[0];
  }

  const inserted = await query<InstituteRow>(
    `INSERT INTO institutes (name, slug, country, website)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
     RETURNING id, name, slug, country, website`,
    ['Lanka Institute of Data & Technology', 'lidt-lk', 'LK', 'https://certtrust.example.lk'],
  );
  return inserted.rows[0];
}

function generateCertificateCode(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CT-${year}-${suffix}`;
}

export async function listTemplates(instituteId?: string): Promise<TemplateRow[]> {
  const res = instituteId
    ? await query<TemplateRow>(
        'SELECT * FROM certificate_templates WHERE institute_id = $1 ORDER BY created_at DESC',
        [instituteId],
      )
    : await query<TemplateRow>('SELECT * FROM certificate_templates ORDER BY created_at DESC');
  return res.rows;
}

export async function createTemplate(params: {
  instituteId: string;
  name: string;
  category: 'course_completion' | 'results' | 'club_role';
  description: string;
  fieldsSchema: TemplateFieldDef[];
  design?: Design;
  createdBy: string;
}): Promise<TemplateRow> {
  const res = await query<TemplateRow>(
    `INSERT INTO certificate_templates (institute_id, name, category, description, fields_schema, created_by, design)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7::jsonb)
     RETURNING *`,
    [
      params.instituteId,
      params.name,
      params.category,
      params.description,
      JSON.stringify(params.fieldsSchema),
      params.createdBy,
      JSON.stringify(params.design ?? null),
    ],
  );
  return res.rows[0];
}

export async function issueCertificateRecord(
  params: {
    institute: InstituteRow;
    templateId?: string | null;
    title: string;
    category: 'course_completion' | 'results' | 'club_role';
    summary: string;
    issuerUserId: string;
    issuerName: string;
    issuerEmail?: string | null;
    recipientEmail: string;
    recipientName: string;
    recipientUserId?: string | null;
    expiresAt?: string | null;
    fields: Record<string, unknown>;
    certificateCode?: string;
    issuedAt?: string;
  },
  transaction?: DbClient,
): Promise<CertificateRow> {
  const certId = crypto.randomUUID();
  const certificateCode = params.certificateCode ?? generateCertificateCode();
  const issuedAt = params.issuedAt ?? new Date().toISOString();
  const expiresAt = params.expiresAt ?? null;
  const { salts, fieldCommitments } = createFieldCommitments(params.fields);
  const { keyId, privateKeyPem } = getSigningKeyMaterial();

  const envelope: SignedCertificateEnvelope = {
    version: 1,
    certId,
    certificateCode,
    instituteId: params.institute.id,
    instituteName: params.institute.name,
    templateId: params.templateId ?? null,
    title: params.title,
    category: params.category,
    summary: params.summary,
    issuerName: params.issuerName,
    recipientName: params.recipientName,
    recipientEmailHash: hashSha256(params.recipientEmail.trim().toLowerCase()),
    issuedAt,
    expiresAt,
    fieldCommitments,
  };

  const { canonicalPayload, payloadHash, signature } = signCertificateEnvelope(envelope, privateKeyPem);

  const write = async (client: DbClient) => {
    const insertRes = await client.query<CertificateRow>(
      `INSERT INTO certificates (
        id, certificate_code, institute_id, template_id, title, category, summary,
        issuer_user_id, issuer_name, recipient_email, recipient_name, recipient_user_id,
        fields, field_salts, issued_at, expires_at,
        canonical_payload, payload_hash, signature, signing_key_id, status
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, $12,
        $13::jsonb, $14::jsonb, $15, $16,
        $17, $18, $19, $20, 'valid'
      )
      RETURNING *`,
      [
        certId,
        certificateCode,
        params.institute.id,
        params.templateId ?? null,
        params.title,
        params.category,
        params.summary,
        params.issuerUserId,
        params.issuerName,
        params.recipientEmail.trim().toLowerCase(),
        params.recipientName,
        params.recipientUserId ?? null,
        JSON.stringify(params.fields),
        JSON.stringify(salts),
        issuedAt,
        expiresAt,
        canonicalPayload,
        payloadHash,
        signature,
        keyId,
      ],
    );

    await client.query(
      `INSERT INTO audit_events (certificate_id, event_type, actor_id, actor_role, actor_email, metadata)
       VALUES ($1, 'issued', $2, 'issuer', $3, $4::jsonb)`,
      [
        certId,
        params.issuerUserId,
        params.issuerEmail ?? null,
        JSON.stringify({
          certificateCode,
          recipientEmail: params.recipientEmail.trim().toLowerCase(),
          title: params.title,
          signingKeyId: keyId,
        }),
      ],
    );

    return insertRes.rows[0];
  };
  return transaction ? write(transaction) : withTransaction(write);
}

export async function listIssuedCertificates(instituteId?: string): Promise<CertificateRow[]> {
  const sql = instituteId
    ? `SELECT c.*, i.name AS institute_name
       FROM certificates c
       JOIN institutes i ON i.id = c.institute_id
       WHERE c.institute_id = $1
       ORDER BY c.issued_at DESC`
    : `SELECT c.*, i.name AS institute_name
       FROM certificates c
       JOIN institutes i ON i.id = c.institute_id
       ORDER BY c.issued_at DESC`;
  const res = await query<CertificateRow>(sql, instituteId ? [instituteId] : undefined);
  return res.rows;
}

export async function revokeCertificate(params: {
  instituteId?: string;
  certificateId: string;
  reason: string;
  actorId: string;
  actorEmail?: string | null;
}): Promise<CertificateRow | null> {
  return withTransaction(async (client) => {
    const res = await client.query<CertificateRow>(
      `UPDATE certificates
       SET status = 'revoked',
           revoked_at = COALESCE(revoked_at, NOW()),
           revocation_reason = $2,
           revoked_by = $3
       WHERE id = $1 AND ($4::uuid IS NULL OR institute_id=$4)
       RETURNING *`,
      [params.certificateId, params.reason, params.actorId, params.instituteId ?? null],
    );

    const row = res.rows[0];
    if (!row) return null;

    await client.query(
      `INSERT INTO audit_events (certificate_id, event_type, actor_id, actor_role, actor_email, metadata)
       VALUES ($1, 'revoked', $2, 'issuer', $3, $4::jsonb)`,
      [
        row.id,
        params.actorId,
        params.actorEmail ?? null,
        JSON.stringify({ certificateCode: row.certificate_code, reason: params.reason }),
      ],
    );

    return row;
  });
}

export async function listHolderCertificates(params: {
  userId: string;
  email?: string | null;
}): Promise<Array<CertificateRow & { shares: ShareRow[] }>> {
  const email = params.email?.trim().toLowerCase() ?? null;
  const certsRes = await query<CertificateRow>(
    `SELECT c.*, i.name AS institute_name, t.design, t.fields_schema
     FROM certificates c
     LEFT JOIN certificate_templates t ON t.id = c.template_id AND t.institute_id = c.institute_id
     JOIN institutes i ON i.id = c.institute_id
     WHERE c.recipient_user_id = $1
        OR (c.recipient_user_id IS NULL AND $2::text IS NOT NULL AND LOWER(c.recipient_email) = $2)
     ORDER BY c.issued_at DESC`,
    [params.userId, email],
  );

  const certs = certsRes.rows;
  if (certs.length === 0) return [];

  const certIds = certs.map((c) => c.id);
  const sharesRes = await query<ShareRow>(
    `SELECT s.*, ARRAY(
       SELECT created_at FROM audit_events a
       WHERE a.share_id = s.id AND event_type = 'verified_view'
         AND metadata->>'state' IN ('valid','revoked','invalid_signature')
       ORDER BY created_at DESC LIMIT 10
     ) AS recent_views FROM certificate_shares s
     WHERE certificate_id = ANY($1::uuid[]) AND s.holder_user_id=$2
     ORDER BY created_at DESC`,
    [certIds, params.userId],
  );

  const sharesByCert = new Map<string, ShareRow[]>();
  for (const share of sharesRes.rows) {
    const list = sharesByCert.get(share.certificate_id) ?? [];
    list.push(share);
    sharesByCert.set(share.certificate_id, list);
  }

  return certs.map((cert) => ({
    ...cert,
    shares: sharesByCert.get(cert.id) ?? [],
  }));
}

export async function createCertificateShare(params: {
  certificateId: string;
  holderUserId: string;
  holderEmail: string;
  label: string;
  disclosedFields: string[];
  expiresAt?: string | null;
  shareToken?: string;
  singleUse?: boolean;
}): Promise<ShareRow | null> {
  return withTransaction(async (client) => {
    const certRes = await client.query<CertificateRow>(
      `SELECT * FROM certificates
       WHERE id = $1
         AND (recipient_user_id = $2 OR (recipient_user_id IS NULL AND LOWER(recipient_email) = LOWER($3)))`,
      [params.certificateId, params.holderUserId, params.holderEmail],
    );
    const cert = certRes.rows[0];
    if (!cert) return null;

    const validFieldKeys = new Set(Object.keys(cert.fields || {}));
    const filteredFields = params.disclosedFields.filter((k) => validFieldKeys.has(k));
    const token = params.shareToken ?? generateShareToken();

    const shareRes = await client.query<ShareRow>(
      `INSERT INTO certificate_shares (
        certificate_id, share_token, holder_user_id, holder_email, label, disclosed_fields, expires_at, single_use
      ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)
      RETURNING *`,
      [
        cert.id,
        token,
        params.holderUserId,
        params.holderEmail.toLowerCase(),
        params.label,
        JSON.stringify(filteredFields),
        params.expiresAt ?? null,
        params.singleUse ?? false,
      ],
    );

    const share = shareRes.rows[0];
    await client.query(
      `INSERT INTO audit_events (certificate_id, share_id, event_type, actor_id, actor_role, actor_email, metadata)
       VALUES ($1, $2, 'shared', $3, 'holder', $4, $5::jsonb)`,
      [
        cert.id,
        share.id,
        params.holderUserId,
        params.holderEmail,
        JSON.stringify({
          label: params.label,
          disclosedFields: filteredFields,
          hiddenCount: Math.max(0, validFieldKeys.size - filteredFields.length),
        }),
      ],
    );

    return share;
  });
}

export async function setShareActiveStatus(params: {
  shareId: string;
  holderUserId: string;
  holderEmail: string;
  isActive: boolean;
}): Promise<ShareRow | null> {
  return withTransaction(async (client) => {
    const res = await client.query<ShareRow>(
      `UPDATE certificate_shares cs
       SET is_active = $4
       FROM certificates c
       WHERE cs.id = $1 AND cs.consumed_at IS NULL
         AND cs.certificate_id = c.id
         AND cs.holder_user_id = $2
         AND (c.recipient_user_id = $2 OR
              (c.recipient_user_id IS NULL AND LOWER(c.recipient_email) = LOWER($3)))
       RETURNING cs.*`,
      [params.shareId, params.holderUserId, params.holderEmail, params.isActive],
    );
    const updated = res.rows[0];
    if (!updated) return null;

    await client.query(
      `INSERT INTO audit_events (certificate_id, share_id, event_type, actor_id, actor_role, actor_email, metadata)
       VALUES ($1, $2, $3, $4, 'holder', $5, $6::jsonb)`,
      [
        updated.certificate_id,
        updated.id,
        params.isActive ? 'shared' : 'share_revoked',
        params.holderUserId,
        params.holderEmail,
        JSON.stringify({ isActive: params.isActive }),
      ],
    );

    return updated;
  });
}

export async function verifyPublicShareToken(
  shareToken: string,
  options?: { consume?: boolean; recordAudit?: boolean; ipHash?: string },
): Promise<VerificationResult> {
  const res = await query<{
    single_use: boolean;
    consumed_at: string | null;
    share_id: string;
    share_token: string;
    is_active: boolean;
    share_expires_at: string | null;
    label: string;
    disclosed_fields: string[];
    cert_id: string;
    certificate_code: string;
    institute_id: string;
    institute_name: string;
    title: string;
    category: 'course_completion' | 'results' | 'club_role';
    summary: string;
    issuer_name: string;
    recipient_name: string;
    issued_at: string;
    cert_expires_at: string | null;
    fields: Record<string, unknown>;
    field_salts: Record<string, string>;
    canonical_payload: string;
    payload_hash: string;
    signature: string;
    signing_key_id: string;
    status: 'valid' | 'revoked';
    revoked_at: string | null;
    revocation_reason: string | null;
  }>(
    `SELECT
       cs.id AS share_id, cs.single_use, cs.consumed_at,
       cs.share_token,
       cs.is_active,
       cs.expires_at AS share_expires_at,
       cs.label,
       cs.disclosed_fields,
       c.id AS cert_id,
       c.certificate_code,
       c.institute_id,
       i.name AS institute_name,
       c.title,
       c.category,
       c.summary,
       c.issuer_name,
       c.recipient_name,
       c.issued_at,
       c.expires_at AS cert_expires_at,
       c.fields,
       c.field_salts,
       c.canonical_payload,
       c.payload_hash,
       c.signature,
       c.signing_key_id,
       c.status,
       c.revoked_at,
       c.revocation_reason
     FROM certificate_shares cs
     JOIN certificates c ON c.id = cs.certificate_id
     JOIN institutes i ON i.id = c.institute_id
     WHERE cs.share_token = $1
     LIMIT 1`,
    [shareToken],
  );

  const row = res.rows[0];
  if (row?.single_use) {
    if (!row.is_active || row.consumed_at) return { state: 'not_found' };
    if (
      [row.share_expires_at, row.cert_expires_at].some((d) => d && new Date(d).getTime() <= Date.now())
    ) {
      return { state: 'expired' };
    }
    // Link previews and browser prefetches must never spend a one-time link.
    if (!options?.consume) return { state: 'confirm' };
    const claimed = await query(
      `UPDATE certificate_shares SET consumed_at = NOW(), is_active = FALSE
       WHERE id = $1 AND single_use AND is_active AND consumed_at IS NULL
         AND (expires_at IS NULL OR expires_at > NOW()) RETURNING id`,
      [row.share_id],
    );
    if (!claimed.rows.length) return { state: 'not_found' };
  }
  const input: VerifiableShareInput | null = row
    ? {
        shareId: row.share_id,
        shareToken: row.share_token,
        shareActive: row.is_active,
        shareExpiresAt: row.share_expires_at,
        label: row.label,
        disclosedFields: Array.isArray(row.disclosed_fields) ? row.disclosed_fields : [],
        certificate: {
          id: row.cert_id,
          certificateCode: row.certificate_code,
          instituteId: row.institute_id,
          instituteName: row.institute_name,
          title: row.title,
          category: row.category,
          summary: row.summary,
          issuerName: row.issuer_name,
          recipientName: row.recipient_name,
          issuedAt: row.issued_at,
          expiresAt: row.cert_expires_at,
          fields: row.fields ?? {},
          fieldSalts: row.field_salts ?? {},
          canonicalPayload: row.canonical_payload,
          payloadHash: row.payload_hash,
          signature: row.signature,
          signingKeyId: row.signing_key_id,
          status: row.status,
          revokedAt: row.revoked_at,
          revocationReason: row.revocation_reason,
        },
      }
    : null;

  const result = evaluateShareVerification(input);

  if (row && options?.recordAudit !== false) {
    await query(
      `INSERT INTO audit_events (certificate_id, share_id, event_type, actor_id, actor_role, metadata, ip_hash)
       VALUES ($1, $2, 'verified_view', 'anonymous-verifier', 'verifier', $3::jsonb, $4)`,
      [
        row.cert_id,
        row.share_id,
        JSON.stringify({ state: result.state, certificateCode: row.certificate_code }),
        options?.ipHash ?? null,
      ],
    ).catch((err) => {
      console.error('[certtrust] Failed to record verified_view audit event:', err);
    });
  }

  return result;
}

export async function listAuditEvents(limit = 50, instituteId?: string): Promise<AuditEventRow[]> {
  const res = await query<AuditEventRow>(
    `SELECT a.*, c.certificate_code, c.title AS certificate_title
     FROM audit_events a
     LEFT JOIN certificates c ON c.id = a.certificate_id
     WHERE ($2::uuid IS NULL OR c.institute_id=$2) ORDER BY a.created_at DESC
     LIMIT $1`,
    [Math.min(200, Math.max(1, limit)), instituteId ?? null],
  );
  return res.rows;
}

export async function recordAiDraftAudit(params: {
  instituteId?: string;
  source: 'template' | 'openai';
  actorId: string;
  actorEmail?: string | null;
  actorRole: string;
  title: string;
  category: string;
}): Promise<void> {
  await query(
    `INSERT INTO audit_events (event_type, actor_id, actor_role, actor_email, metadata)
     VALUES ('ai_draft_created', $1, $2, $3, $4::jsonb)`,
    [
      params.actorId,
      params.actorRole,
      params.actorEmail ?? null,
      JSON.stringify({
        title: params.title,
        category: params.category,
        source: params.source,
        instituteId: params.instituteId,
      }),
    ],
  );
}
