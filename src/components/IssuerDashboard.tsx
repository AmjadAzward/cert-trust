'use client';

import { CertificateFilters } from '@/components/CertificateFilters';
import { defaultFilters, filterCertificates } from '@/lib/certificateLookup';

import {
  AlertTriangle,
  Award,
  CheckCircle2,
  FileText,
  History,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

interface TemplateField {
  key: string;
  label: string;
  type: 'text' | 'number' | 'date';
  required: boolean;
  defaultSensitive: boolean;
}

interface Template {
  id: string;
  name: string;
  category: 'course_completion' | 'results' | 'club_role';
  description: string;
  fields_schema: TemplateField[];
}

interface Certificate {
  id: string;
  certificate_code: string;
  title: string;
  category: 'course_completion' | 'results' | 'club_role';
  summary: string;
  recipient_name: string;
  recipient_email: string;
  issued_at: string;
  status: 'valid' | 'revoked';
  revocation_reason: string | null;
  payload_hash: string;
  signing_key_id: string;
  fields: Record<string, unknown>;
}

interface AuditEvent {
  id: string;
  certificate_code: string | null;
  certificate_title: string | null;
  event_type: string;
  actor_id: string;
  actor_role: string;
  actor_email: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

interface Props {
  issuerName: string;
  issuerEmail: string | null;
  instituteName: string;
}

type Tab = 'issue' | 'certificates' | 'templates' | 'audit';

export function IssuerDashboard({ issuerName, issuerEmail, instituteName }: Props) {
  const [tab, setTab] = useState<Tab>('issue');
  const [templates, setTemplates] = useState<Template[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [filters, setFilters] = useState(defaultFilters);
  const visibleCertificates = filterCertificates(certificates, filters);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Issue form state
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<'course_completion' | 'results' | 'club_role'>(
    'course_completion',
  );
  const [summary, setSummary] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientUserId, setRecipientUserId] = useState('');
  const [fieldEntries, setFieldEntries] = useState<Array<{ key: string; value: string }>>([
    { key: 'course', value: '' },
    { key: 'grade', value: '' },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [draftingAi, setDraftingAi] = useState(false);

  // Revoke state
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokeReason, setRevokeReason] = useState('');

  // Template form state
  const [tplName, setTplName] = useState('');
  const [tplCategory, setTplCategory] = useState<'course_completion' | 'results' | 'club_role'>(
    'course_completion',
  );
  const [tplDescription, setTplDescription] = useState('');
  const [tplFields, setTplFields] = useState<TemplateField[]>([
    { key: 'course', label: 'Course Name', type: 'text', required: true, defaultSensitive: false },
    { key: 'grade', label: 'Final Grade', type: 'text', required: true, defaultSensitive: true },
  ]);

  const fetchIssuerWorkspace = useCallback(async () => {
    const [tplRes, certRes, auditRes] = await Promise.all([
      fetch('/api/issuer/templates'),
      fetch('/api/issuer/certificates'),
      fetch('/api/issuer/audit?limit=40'),
    ]);

    if (!tplRes.ok || !certRes.ok || !auditRes.ok) {
      throw new Error('Failed to load issuer workspace data.');
    }

    const [tplJson, certJson, auditJson] = await Promise.all([
      tplRes.json() as Promise<{ templates: Template[] }>,
      certRes.json() as Promise<{ certificates: Certificate[] }>,
      auditRes.json() as Promise<{ events: AuditEvent[] }>,
    ]);

    return {
      templates: tplJson.templates ?? [],
      certificates: certJson.certificates ?? [],
      events: auditJson.events ?? [],
    };
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchIssuerWorkspace();
      setTemplates(data.templates);
      setCertificates(data.certificates);
      setAuditEvents(data.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, [fetchIssuerWorkspace]);

  useEffect(() => {
    let active = true;
    fetchIssuerWorkspace()
      .then((data) => {
        if (!active) return;
        setTemplates(data.templates);
        setCertificates(data.certificates);
        setAuditEvents(data.events);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load dashboard data');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchIssuerWorkspace]);

  function handleSelectTemplate(tplId: string) {
    setSelectedTemplateId(tplId);
    const tpl = templates.find((t) => t.id === tplId);
    if (!tpl) return;
    setCategory(tpl.category);
    if (!title) setTitle(tpl.name);
    if (!summary && tpl.description) setSummary(tpl.description);
    setFieldEntries(
      tpl.fields_schema.map((f) => ({
        key: f.key,
        value: '',
      })),
    );
  }

  async function handleAiDraft() {
    if (!title.trim()) {
      setError('Enter a certificate title before asking the AI helper to draft wording.');
      return;
    }
    setDraftingAi(true);
    setError(null);
    try {
      const fieldsObj: Record<string, string> = {};
      for (const f of fieldEntries) {
        if (f.key.trim() && f.value.trim()) fieldsObj[f.key.trim()] = f.value.trim();
      }
      const res = await fetch('/api/issuer/ai-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          title,
          recipientName: recipientName || undefined,
          fields: fieldsObj,
        }),
      });
      const data = (await res.json()) as { draft?: string; error?: string; note?: string };
      if (!res.ok || !data.draft) {
        throw new Error(data.error || 'AI draft failed');
      }
      setSummary(data.draft);
      setNotice(data.note || 'Draft inserted. Review before issuing.');
      void loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate draft');
    } finally {
      setDraftingAi(false);
    }
  }

  async function handleIssueSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const fields: Record<string, string | number> = {};
      for (const entry of fieldEntries) {
        const k = entry.key.trim();
        const v = entry.value.trim();
        if (!k || !v) continue;
        fields[k] = v;
      }

      const res = await fetch('/api/issuer/certificates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId: selectedTemplateId || null,
          title,
          category,
          summary,
          recipientName,
          recipientEmail,
          recipientUserId: recipientUserId.trim() || null,
          fields,
        }),
      });

      const data = (await res.json()) as { certificate?: Certificate; error?: string };
      if (!res.ok || !data.certificate) {
        throw new Error(data.error || 'Failed to issue certificate');
      }

      setNotice(
        `Issued & Ed25519-signed certificate ${data.certificate.certificate_code} for ${data.certificate.recipient_name}.`,
      );
      setTitle('');
      setSummary('');
      setRecipientName('');
      setRecipientEmail('');
      setRecipientUserId('');
      setFilters(defaultFilters);
      setTab('certificates');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to issue certificate');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevoke(certId: string) {
    if (!revokeReason.trim()) {
      setError('Please enter a revocation reason.');
      return;
    }
    setError(null);
    try {
      const res = await fetch(`/api/issuer/certificates/${certId}/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: revokeReason.trim() }),
      });
      const data = (await res.json()) as { error?: string; certificate?: Certificate };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to revoke certificate');
      }
      setRevokingId(null);
      setRevokeReason('');
      setNotice(`Certificate ${data.certificate?.certificate_code ?? ''} revoked.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke certificate');
    }
  }

  async function handleCreateTemplate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/issuer/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: tplName,
          category: tplCategory,
          description: tplDescription,
          fieldsSchema: tplFields.filter((f) => f.key.trim() && f.label.trim()),
        }),
      });
      const data = (await res.json()) as { error?: string; template?: Template };
      if (!res.ok || !data.template) {
        throw new Error(data.error || 'Failed to create template');
      }
      setTplName('');
      setTplDescription('');
      setNotice(`Created template "${data.template.name}".`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create template');
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 workspace-heading rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
            {instituteName}
          </p>
          <h1 className="text-2xl font-bold text-slate-900">Issuer Console</h1>
          <p className="text-sm text-slate-600">
            Signed in as <span className="font-medium text-slate-800">{issuerName}</span>
            {issuerEmail ? ` (${issuerEmail})` : ''}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['issue', 'Issue Certificate', Plus],
              ['certificates', `Issued (${certificates.length})`, Award],
              ['templates', `Templates (${templates.length})`, FileText],
              ['audit', `Audit Trail (${auditEvents.length})`, History],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium cursor-pointer transition-colors ${
                tab === id
                  ? 'bg-brand-700 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading issuer workspace...
        </div>
      ) : null}

      {/* TAB: ISSUE */}
      {!loading && tab === 'issue' && (
        <form
          onSubmit={handleIssueSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-6"
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Template (optional)
              </label>
              <select
                value={selectedTemplateId}
                onChange={(e) => handleSelectTemplate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Custom certificate (no template)</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.category})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as 'course_completion' | 'results' | 'club_role')
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="course_completion">Course Completion</option>
                <option value="results">Examination Results</option>
                <option value="club_role">Club &amp; Society Role</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Certificate Title *
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Applied Machine Learning & Statistical Inference"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Student Full Name *
              </label>
              <input
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="e.g. Nimali Silva"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Student Email *
              </label>
              <input
                required
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="nimali.silva@student.lidt.lk"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ThunderID User ID (optional — auto-links by email if omitted)
              </label>
              <input
                value={recipientUserId}
                onChange={(e) => setRecipientUserId(e.target.value)}
                placeholder="Optional ThunderID sub UUID"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Citation / Summary Wording
                </label>
                <button
                  type="button"
                  onClick={handleAiDraft}
                  disabled={draftingAi}
                  className="inline-flex items-center gap-1 rounded-md border border-brand-300 bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-800 hover:bg-brand-100 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {draftingAi ? 'Drafting...' : 'AI Draft Wording (Draft-Only)'}
                </button>
              </div>
              <textarea
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Concise description of what this certificate certifies..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Certificate Fields (Selectively Disclosable)
              </h3>
              <button
                type="button"
                onClick={() => setFieldEntries([...fieldEntries, { key: '', value: '' }])}
                className="text-xs font-semibold text-brand-700 hover:underline cursor-pointer"
              >
                + Add field
              </button>
            </div>
            <div className="space-y-2">
              {fieldEntries.map((entry, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_auto] items-center gap-2 sm:flex">
                  <input
                    value={entry.key}
                    onChange={(e) => {
                      const next = [...fieldEntries];
                      next[idx] = { ...entry, key: e.target.value };
                      setFieldEntries(next);
                    }}
                    placeholder="field_key (e.g. grade)"
                    className="col-span-2 w-full sm:w-1/3 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono"
                  />
                  <input
                    value={entry.value}
                    onChange={(e) => {
                      const next = [...fieldEntries];
                      next[idx] = { ...entry, value: e.target.value };
                      setFieldEntries(next);
                    }}
                    placeholder="Value (e.g. A+)"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setFieldEntries(fieldEntries.filter((_, i) => i !== idx))}
                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    aria-label="Remove field"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-800 cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Signing & Issuing...' : 'Sign with Ed25519 & Issue Certificate'}
            </button>
          </div>
        </form>
      )}

      {/* TAB: CERTIFICATES */}
      {!loading && tab === 'certificates' && (
        <div className="space-y-4">
          {certificates.length > 0 && (
            <CertificateFilters filters={filters} onChange={setFilters}
            count={visibleCertificates.length} total={certificates.length}
            placeholder="Search title, code or recipient" />
          )}
          {certificates.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No certificates issued yet.
            </div>
          ) : (
            visibleCertificates.map((cert) => (
              <div
                key={cert.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-semibold rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                        {cert.certificate_code}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          cert.status === 'valid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {cert.status.toUpperCase()}
                      </span>
                      <span className="text-xs text-slate-500">
                        {new Date(cert.issued_at).toLocaleDateString()}
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900 mt-1">{cert.title}</h3>
                    <p className="text-sm text-slate-600">
                      Recipient: <span className="font-medium">{cert.recipient_name}</span> (
                      {cert.recipient_email})
                    </p>
                  </div>

                  {cert.status === 'valid' && (
                    <button
                      type="button"
                      onClick={() => {
                        setRevokingId(cert.id);
                        setRevokeReason('');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer self-start"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Revoke Certificate
                    </button>
                  )}
                </div>

                {cert.status === 'revoked' && cert.revocation_reason && (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    Revocation reason: {cert.revocation_reason}
                  </p>
                )}

                {revokingId === cert.id && (
                  <div className="flex flex-col sm:flex-row gap-2 rounded-lg border border-red-200 bg-red-50/70 p-3">
                    <input
                      value={revokeReason}
                      onChange={(e) => setRevokeReason(e.target.value)}
                      placeholder="Reason for revoking this certificate..."
                      className="flex-1 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => handleRevoke(cert.id)}
                      className="rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-800 cursor-pointer"
                    >
                      Confirm Revoke
                    </button>
                    <button
                      type="button"
                      onClick={() => setRevokingId(null)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 text-xs">
                  {Object.entries(cert.fields || {}).map(([k, v]) => (
                    <span
                      key={k}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-700"
                    >
                      <span className="font-semibold">{k}:</span> {String(v)}
                    </span>
                  ))}
                </div>

                <p className="text-[11px] font-mono text-slate-400 truncate">
                  SHA-256: {cert.payload_hash} &bull; Key: {cert.signing_key_id}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: TEMPLATES */}
      {!loading && tab === 'templates' && (
        <div className="grid gap-6 md:grid-cols-2">
          <form
            onSubmit={handleCreateTemplate}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
          >
            <h2 className="text-lg font-semibold text-slate-900">Create Certificate Template</h2>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Template Name *
              </label>
              <input
                required
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="e.g. Honours Thesis Distinction"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={tplCategory}
                onChange={(e) =>
                  setTplCategory(e.target.value as 'course_completion' | 'results' | 'club_role')
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="course_completion">Course Completion</option>
                <option value="results">Examination Results</option>
                <option value="club_role">Club &amp; Society Role</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Description
              </label>
              <textarea
                rows={2}
                value={tplDescription}
                onChange={(e) => setTplDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-semibold text-slate-700">Schema Fields</span>
                <button
                  type="button"
                  onClick={() =>
                    setTplFields([
                      ...tplFields,
                      { key: '', label: '', type: 'text', required: true, defaultSensitive: false },
                    ])
                  }
                  className="text-xs font-semibold text-brand-700 hover:underline cursor-pointer"
                >
                  + Add field
                </button>
              </div>
              {tplFields.map((f, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    value={f.key}
                    onChange={(e) => {
                      const next = [...tplFields];
                      next[idx] = { ...f, key: e.target.value };
                      setTplFields(next);
                    }}
                    placeholder="key"
                    className="col-span-6 sm:col-span-4 rounded border border-slate-300 px-2 py-1 text-xs font-mono"
                  />
                  <input
                    value={f.label}
                    onChange={(e) => {
                      const next = [...tplFields];
                      next[idx] = { ...f, label: e.target.value };
                      setTplFields(next);
                    }}
                    placeholder="Label"
                    className="col-span-6 sm:col-span-5 rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                  <label className="col-span-12 sm:col-span-3 flex items-center gap-1 text-[11px] text-slate-600">
                    <input
                      type="checkbox"
                      checked={f.defaultSensitive}
                      onChange={(e) => {
                        const next = [...tplFields];
                        next[idx] = { ...f, defaultSensitive: e.target.checked };
                        setTplFields(next);
                      }}
                    />
                    Sensitive
                  </label>
                </div>
              ))}
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-brand-700 py-2 text-sm font-semibold text-white hover:bg-brand-800 cursor-pointer"
            >
              Save Template
            </button>
          </form>

          <div className="space-y-3">
            {templates.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-2"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-slate-900">{t.name}</h3>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {t.category}
                  </span>
                </div>
                <p className="text-xs text-slate-600">{t.description}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {t.fields_schema.map((f) => (
                    <span
                      key={f.key}
                      className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-mono text-slate-700"
                    >
                      {f.key}
                      {f.defaultSensitive ? ' (sensitive)' : ''}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: AUDIT TRAIL */}
      {!loading && tab === 'audit' && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-x-auto" role="region" aria-label="Audit trail" tabIndex={0}>
          <table className="min-w-[46rem] w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Certificate</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditEvents.map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                    {new Date(ev.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                      {ev.event_type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-slate-700">
                    {ev.certificate_code || '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {ev.actor_email || ev.actor_id} ({ev.actor_role})
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 font-mono max-w-xs truncate">
                    {JSON.stringify(ev.metadata)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
