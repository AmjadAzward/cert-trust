-- CertTrust PostgreSQL Schema
-- Works identically on local Docker Postgres, Supabase Postgres, and PGlite.
-- Uses built-in PostgreSQL gen_random_uuid() (Postgres 13+).

CREATE TABLE IF NOT EXISTS institutes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  country TEXT NOT NULL DEFAULT 'LK',
  website TEXT,
  thunderid_ou_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS certificate_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institute_id UUID NOT NULL REFERENCES institutes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('course_completion', 'results', 'club_role')),
  description TEXT NOT NULL DEFAULT '',
  fields_schema JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (institute_id, name)
);

CREATE TABLE IF NOT EXISTS certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_code TEXT NOT NULL UNIQUE,
  institute_id UUID NOT NULL REFERENCES institutes(id) ON DELETE CASCADE,
  template_id UUID REFERENCES certificate_templates(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('course_completion', 'results', 'club_role')),
  summary TEXT NOT NULL DEFAULT '',
  issuer_user_id TEXT NOT NULL,
  issuer_name TEXT NOT NULL,
  recipient_email TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  recipient_user_id TEXT,
  fields JSONB NOT NULL DEFAULT '{}'::jsonb,
  field_salts JSONB NOT NULL DEFAULT '{}'::jsonb,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  canonical_payload TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  signature TEXT NOT NULL,
  signing_key_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'valid' CHECK (status IN ('valid', 'revoked')),
  revoked_at TIMESTAMPTZ,
  revocation_reason TEXT,
  revoked_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_certificates_recipient_email
  ON certificates (LOWER(recipient_email));

CREATE INDEX IF NOT EXISTS idx_certificates_recipient_user_id
  ON certificates (recipient_user_id);

CREATE INDEX IF NOT EXISTS idx_certificates_institute_id
  ON certificates (institute_id, created_at DESC);

CREATE TABLE IF NOT EXISTS certificate_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_id UUID NOT NULL REFERENCES certificates(id) ON DELETE CASCADE,
  share_token TEXT NOT NULL UNIQUE,
  holder_user_id TEXT NOT NULL,
  holder_email TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT 'Employer Verification Link',
  disclosed_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_certificate_shares_cert_id
  ON certificate_shares (certificate_id, created_at DESC);

CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_id UUID REFERENCES certificates(id) ON DELETE SET NULL,
  share_id UUID REFERENCES certificate_shares(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL CHECK (
    event_type IN ('issued', 'shared', 'share_revoked', 'verified_view', 'revoked', 'ai_draft_created')
  ),
  actor_id TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  actor_email TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_events_created_at
  ON audit_events (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_events_certificate_id
  ON audit_events (certificate_id, created_at DESC);

ALTER TABLE certificate_shares ADD COLUMN IF NOT EXISTS single_use BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE certificate_shares ADD COLUMN IF NOT EXISTS consumed_at TIMESTAMPTZ;
ALTER TABLE certificate_templates ADD COLUMN IF NOT EXISTS design JSONB;
CREATE INDEX IF NOT EXISTS audit_share_views ON audit_events (share_id, created_at DESC)
  WHERE event_type = 'verified_view';

CREATE TABLE IF NOT EXISTS account_profiles (
  user_id TEXT PRIMARY KEY,
  public_id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  display_name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  published BOOLEAN NOT NULL DEFAULT FALSE,
  share_ids UUID[] NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS notification_reads (
  user_id TEXT NOT NULL,
  event_id UUID NOT NULL REFERENCES audit_events(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, event_id)
);

CREATE TABLE IF NOT EXISTS account_passkeys (
  subject text PRIMARY KEY,
  credential text UNIQUE NOT NULL,
  public_key text NOT NULL,
  counter bigint NOT NULL,
  recovery_hash text NOT NULL,
  verified_session text NOT NULL
);
CREATE TABLE IF NOT EXISTS passkey_challenges (
  session_hash text PRIMARY KEY,
  action text NOT NULL,
  challenge text NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '5 minutes'
);

CREATE TABLE IF NOT EXISTS thunder_signin_state (
  state_key text PRIMARY KEY,
  payload text NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS thunder_signin_expiry ON thunder_signin_state(expires_at);

ALTER TABLE account_profiles ADD COLUMN IF NOT EXISTS handle text;
CREATE UNIQUE INDEX IF NOT EXISTS profile_handles ON account_profiles(handle);
CREATE UNIQUE INDEX IF NOT EXISTS institute_org ON institutes(thunderid_ou_id) WHERE thunderid_ou_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS certificate_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), certificate_id uuid NOT NULL REFERENCES certificates(id) ON DELETE CASCADE,
 requester text NOT NULL, kind text NOT NULL, note text NOT NULL, created_at timestamptz DEFAULT now(), closed_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS open_request ON certificate_requests(certificate_id,requester,kind) WHERE closed_at IS NULL;

CREATE TABLE IF NOT EXISTS workspace_sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), subject text NOT NULL, fingerprint text UNIQUE NOT NULL,
 device text NOT NULL, started timestamptz DEFAULT now(), seen timestamptz DEFAULT now(), revoked timestamptz, unfamiliar boolean DEFAULT false
);
CREATE INDEX IF NOT EXISTS workspace_owner ON workspace_sessions(subject,seen);
CREATE TABLE IF NOT EXISTS additional_passkeys (
 subject text REFERENCES account_passkeys(subject) ON DELETE CASCADE,
 credential text PRIMARY KEY, public_key text NOT NULL, counter bigint NOT NULL, created_at timestamptz DEFAULT now()
);
