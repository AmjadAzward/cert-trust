import { getTokenPermissions, hasPermission } from '@thunderid/node';
import { createRemoteJWKSet, JWTPayload, jwtVerify } from 'jose';

export interface AuthenticatedSession {
  deviceId?: string;
  sub: string;
  email: string | null;
  name: string | null;
  roles: string[];
  groups: string[];
  permissions: string[];
  ouId: string | null;
  actorSub: string | null;
  accessToken: string;
}

export const PERMISSIONS = {
  CERT_ISSUE: 'certtrust:certificates:issue',
  CERT_REVOKE: 'certtrust:certificates:revoke',
  TEMPLATES_MANAGE: 'certtrust:templates:manage',
  AUDIT_VIEW: 'certtrust:audit:view',
  WALLET_READ: 'certtrust:wallet:read',
  SHARES_MANAGE: 'certtrust:shares:manage',
  DRAFTS_CREATE: 'certtrust:drafts:create',
  SYSTEM_ROOT: 'system',
} as const;

let cachedJwksUrl: string | null = null;
let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getRemoteJwks(baseUrl: string): ReturnType<typeof createRemoteJWKSet> {
  const normalized = baseUrl.replace(/\/+$/, '');
  const jwksUrl = `${normalized}/oauth2/jwks`;
  if (!cachedJwks || cachedJwksUrl !== jwksUrl) {
    cachedJwksUrl = jwksUrl;
    cachedJwks = createRemoteJWKSet(new URL(jwksUrl));
  }
  return cachedJwks;
}

function toStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
}

/**
 * Verifies a ThunderID JWT access token against ThunderID's JWKS endpoint
 * and extracts identity, roles, groups, and permission scopes.
 */
export async function verifyThunderIdAccessToken(
  accessToken: string,
  options?: {
    baseUrl?: string;
    expectedAudience?: string;
    jwks?: ReturnType<typeof createRemoteJWKSet>;
  },
): Promise<AuthenticatedSession> {
  const baseUrl = (options?.baseUrl || process.env.NEXT_PUBLIC_THUNDERID_BASE_URL || '').replace(
    /\/+$/,
    '',
  );
  if (!baseUrl) {
    throw new Error('NEXT_PUBLIC_THUNDERID_BASE_URL is not configured');
  }

  const jwks = options?.jwks ?? getRemoteJwks(baseUrl);
  const audience =
    options?.expectedAudience || process.env.THUNDERID_EXPECTED_AUDIENCE?.trim() || undefined;

  const { payload } = await jwtVerify(accessToken, jwks, {
    issuer: baseUrl,
    ...(audience ? { audience } : {}),
  });

  return sessionFromJwtPayload(payload, accessToken);
}

export function sessionFromJwtPayload(payload: JWTPayload, accessToken: string): AuthenticatedSession {
  const sub = typeof payload.sub === 'string' ? payload.sub : '';
  if (!sub) {
    throw new Error('Token missing sub claim');
  }

  const record = payload as Record<string, unknown>;
  const email =
    typeof record.email === 'string'
      ? record.email
      : typeof record.username === 'string' && record.username.includes('@')
        ? record.username
        : null;
  const name =
    typeof record.name === 'string'
      ? record.name
      : typeof record.given_name === 'string'
        ? record.given_name
        : email;

  const roles = toStringArray(record.roles);
  const groups = toStringArray(record.groups);
  const permissions = getTokenPermissions(accessToken);
  const ouId = typeof record.ouId === 'string' ? record.ouId : null;

  const act = record.act as Record<string, unknown> | undefined;
  const actorSub = act && typeof act.sub === 'string' ? act.sub : null;

  return {
    sub,
    email,
    name,
    roles,
    groups,
    permissions,
    ouId,
    actorSub,
    accessToken,
  };
}

function hasRole(session: AuthenticatedSession, targetRoles: string[]): boolean {
  const normalized = new Set([...session.roles, ...session.groups].map((r) => r.toLowerCase()));
  return targetRoles.some((t) => normalized.has(t.toLowerCase()));
}

export function hasCertTrustPermission(session: AuthenticatedSession, required: string): boolean {
  if (
    hasPermission(session.permissions, PERMISSIONS.SYSTEM_ROOT, { hierarchical: true, delimiter: ':' })
  ) {
    return true;
  }
  return hasPermission(session.permissions, required, { hierarchical: true, delimiter: ':' });
}

/**
 * True only for human/service Issuer staff — NEVER for a draft-only AI agent.
 */
export function isIssuerSession(session: AuthenticatedSession): boolean {
  if (hasCertTrustPermission(session, PERMISSIONS.CERT_ISSUE)) {
    return true;
  }
  return hasRole(session, ['issuer', 'admin', 'institute_staff', 'system']);
}

export function canRevokeCertificates(session: AuthenticatedSession): boolean {
  if (hasCertTrustPermission(session, PERMISSIONS.CERT_REVOKE)) {
    return true;
  }
  return hasRole(session, ['issuer', 'admin', 'institute_staff', 'system']);
}

export function canManageTemplates(session: AuthenticatedSession): boolean {
  if (hasCertTrustPermission(session, PERMISSIONS.TEMPLATES_MANAGE)) {
    return true;
  }
  return hasRole(session, ['issuer', 'admin', 'institute_staff', 'system']);
}

export function canViewAudit(session: AuthenticatedSession): boolean {
  if (hasCertTrustPermission(session, PERMISSIONS.AUDIT_VIEW)) {
    return true;
  }
  return hasRole(session, ['issuer', 'admin', 'institute_staff', 'system']);
}

export function canUseAiDraftHelper(session: AuthenticatedSession): boolean {
  if (hasCertTrustPermission(session, PERMISSIONS.DRAFTS_CREATE)) {
    return true;
  }
  return isIssuerSession(session) || hasRole(session, ['draft_agent', 'ai_helper']);
}

export function canAccessStudentWallet(session: AuthenticatedSession): boolean {
  if (hasCertTrustPermission(session, PERMISSIONS.WALLET_READ)) {
    return true;
  }
  return Boolean(session.sub);
}
