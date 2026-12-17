'use client';
import { Connections } from '@/components/Connections';
import { Offline } from './Offline';
import { Requests } from './Requests';
import { Workspace } from './Workspace';
import { linkedInUrl } from '@/lib/linkedin';
import { T } from '@/components/Preferences';

import { CertificateFilters } from '@/components/CertificateFilters';
import { Skeleton, Toast } from './Feedback';
import type { Design } from '@/lib/design';
import { certificateStatus, defaultFilters, filterCertificates } from '@/lib/certificateLookup';

import {
  Award,
  Layers,
  GraduationCap,
  Check,
  Copy,
  Eye,
  EyeOff,
  ExternalLink,
  Printer,
  QrCode,
  Share2,
  ShieldCheck,
  Wallet as WalletIcon,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useCallback, useEffect, useState } from 'react';

interface ShareLink {
  single_use: boolean;
  consumed_at: string | null;
  recent_views: string[];
  id: string;
  share_token: string;
  label: string;
  disclosed_fields: string[];
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
}

interface WalletCertificate {
  design?: Design;
  fields_schema?: { key: string; defaultSensitive: boolean }[];
  expires_at: string | null;
  id: string;
  certificate_code: string;
  institute_name: string;
  title: string;
  category: 'course_completion' | 'results' | 'club_role';
  summary: string;
  issuer_name: string;
  recipient_name: string;
  recipient_email: string;
  issued_at: string;
  status: 'valid' | 'revoked';
  revocation_reason: string | null;
  fields: Record<string, unknown>;
  payload_hash: string;
  signing_key_id: string;
  shares: ShareLink[];
}

interface Props {
  studentName: string;
  studentEmail: string | null;
  studentSub: string;
}

export function StudentWallet({ studentName, studentEmail, studentSub }: Props) {
  const [certificates, setCertificates] = useState<WalletCertificate[]>([]);
  const [filters, setFilters] = useState(defaultFilters);
  const visibleCertificates = filterCertificates(certificates, filters);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Share builder modal / drawer state per certificate
  const [activeCertId, setActiveCertId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(clock);
  }, []);
  const [expiry, setExpiry] = useState('');
  const [singleUse, setSingleUse] = useState(false);
  const [shareLabel, setShareLabel] = useState('Employer Verification Link');
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [creatingShare, setCreatingShare] = useState(false);

  // QR preview modal state
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrShareUrl, setQrShareUrl] = useState<string | null>(null);
  const [qrTitle, setQrTitle] = useState<string>('');
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [printCert, setPrintCert] = useState<WalletCertificate | null>(null);

  const fetchWalletCertificates = useCallback(async () => {
    const res = await fetch('/api/wallet/certificates');
    const data = (await res.json()) as {
      certificates?: WalletCertificate[];
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || 'Failed to load wallet');
    }
    return data.certificates ?? [];
  }, []);

  const loadWallet = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCertificates(await fetchWalletCertificates());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load wallet');
    } finally {
      setLoading(false);
    }
  }, [fetchWalletCertificates]);

  useEffect(() => {
    let active = true;
    fetchWalletCertificates()
      .then((certs) => {
        if (active) setCertificates(certs);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load wallet');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchWalletCertificates]);

  function openShareBuilder(cert: WalletCertificate) {
    setActiveCertId(cert.id);
    setExpiry('');
    setSingleUse(false);
    setShareLabel('Employer Verification Link');
    // Default: hide sensitive-looking keys such as `grade` or `gpa` so privacy is opt-in
    const keys = Object.keys(cert.fields || {});
    const sensitive = new Set(
      cert.fields_schema?.filter((field) => field.defaultSensitive).map((field) => field.key),
    );
    setSelectedFields(
      keys.filter((k) => !sensitive.has(k) && !['grade', 'gpa'].includes(k.toLowerCase())),
    );
  }

  async function handleCreateShare(certId: string) {
    if (expiry && Date.parse(expiry) <= now) {
      setError('Choose a future link expiry.');
      return;
    }
    setCreatingShare(true);
    setError(null);
    try {
      const res = await fetch('/api/wallet/shares', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          certificateId: certId,
          label: shareLabel.trim() || 'Employer Verification Link',
          singleUse,
          expiresAt: expiry ? new Date(expiry).toISOString() : null,
          disclosedFields: selectedFields,
        }),
      });
      const data = (await res.json()) as { share?: ShareLink; error?: string };
      if (!res.ok || !data.share) {
        throw new Error(data.error || 'Failed to create share link');
      }
      setActiveCertId(null);
      await loadWallet();
      await openQrModal(data.share.share_token, data.share.label);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create share link');
    } finally {
      setCreatingShare(false);
    }
  }

  async function toggleShare(share: ShareLink) {
    try {
      const res = await fetch(`/api/wallet/shares/${share.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !share.is_active }),
      });
      if (!res.ok) throw new Error('Failed to update share status');
      await loadWallet();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update share');
    }
  }

  async function openQrModal(shareToken: string, title: string) {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const url = `${origin}/verify/${shareToken}`;
    const dataUrl = await QRCode.toDataURL(url, { width: 280, margin: 2 });
    setQrDataUrl(dataUrl);
    setQrShareUrl(url);
    setQrTitle(title);
  }

  async function copyShareUrl(shareToken: string) {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    await navigator.clipboard.writeText(`${origin}/verify/${shareToken}`);
    setCopiedToken(shareToken);
    setTimeout(() => setCopiedToken(null), 2000);
  }

  async function handlePrintCertificate(cert: WalletCertificate) {
    setQrDataUrl(null);
    const activeShare = cert.shares.find(
      (s) => s.is_active && !s.single_use && (!s.expires_at || Date.parse(s.expires_at) > now),
    );
    if (activeShare) {
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const dataUrl = await QRCode.toDataURL(`${origin}/verify/${activeShare.share_token}`, {
        width: 140,
        margin: 1,
      });
      setQrDataUrl(dataUrl);
    }
    setPrintCert(cert);
    setTimeout(() => window.print(), 150);
  }

  const [grid, setGrid] = useState(true);
  useEffect(() => {
    if (!loading && location.hash.startsWith('#record-')) {
      const timer = setTimeout(() => {
        setGrid(false);
        requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.focus());
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [loading]);
  const active = certificates.filter((c) => certificateStatus(c) === 'valid');
  const badges = (
    [
      ['First achievement', Award, active.length >= 1],
      ['Triple milestone', Layers, active.length >= 3],
      ['Course graduate', GraduationCap, active.some((c) => c.category === 'course_completion')],
    ] as const
  ).filter(([, , earned]) => earned);
  return (
    <Workspace
      student
      identity={studentEmail || studentName}
      heading={
        <div className="no-print workspace-heading rounded-xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex shrink-0 h-11 w-11 items-center justify-center rounded-xl bg-brand-100 text-brand-800">
              <WalletIcon className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                <T>{'Student Certificate Wallet'}</T>
              </h1>
              <p className="text-sm text-slate-600">
                {studentName}
                {studentEmail ? ` (${studentEmail})` : ''} &bull;{' '}
                <span className="font-mono text-xs">{studentSub.slice(0, 12)}...</span>
              </p>
            </div>
          </div>
          <div className="text-xs text-slate-500">
            <T>{'Control exactly which attributes employers see before sharing.'}</T>
          </div>
        </div>
      }
    >
      <a
        className="no-print block rounded-2xl bg-brand-50 p-4 text-brand-800 font-bold"
        href="/credentials"
      >
        OpenID4VC · Collect and present a profile credential →
      </a>
      {copiedToken && <Toast key={copiedToken}>Verification link copied</Toast>}
      <details className="no-print rounded-2xl border border-slate-200 bg-white p-4">
        <summary className="cursor-pointer text-sm font-bold">
          <T>{'My ThunderID wallet card'}</T>
        </summary>
        <div className="mt-4 max-w-md space-y-3 rounded-2xl bg-linear-to-br from-indigo-950 via-violet-800 to-indigo-600 p-6 text-white">
          <p className="text-xs uppercase tracking-widest">CertTrust · Wallet ID</p>
          <h2 className="text-2xl font-bold">{studentName}</h2>
          <p>{studentEmail}</p>
          <p className="font-mono text-xs">{studentSub}</p>
          <p className="text-xs">
            <T>{'Linked to your ThunderID account. Does not certify enrollment.'}</T>
          </p>
        </div>
      </details>
      {error && (
        <div className="no-print rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Printable Certificate View (visible on print) */}
      {printCert && (
        <div className="hidden print:block print-certificate rounded-2xl bg-white p-10 space-y-6">
          <div className="flex items-start justify-between border-b border-slate-200 pb-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-brand-700">
                {printCert.institute_name}
              </p>
              <h2 className="text-3xl font-bold text-slate-900 mt-1">{printCert.title}</h2>
              <p className="text-sm text-slate-600 mt-1">
                Awarded to <span className="font-semibold">{printCert.recipient_name}</span>
              </p>
            </div>
            {qrDataUrl && <img src={qrDataUrl} alt="Verification QR" className="h-28 w-28" />}
          </div>
          <p className="text-sm text-slate-700">{printCert.summary}</p>
          <div className="grid grid-cols-2 gap-3 text-sm">
            {Object.entries(printCert.fields || {}).map(([k, v]) => (
              <div key={k} className="rounded border border-slate-200 p-3">
                <div className="text-xs uppercase text-slate-500">{k}</div>
                <div className="font-semibold text-slate-900">{String(v)}</div>
              </div>
            ))}
          </div>
          <div className="text-xs font-mono text-slate-500 border-t border-slate-200 pt-4">
            Certificate ID: {printCert.certificate_code} &bull; Issued:{' '}
            {new Date(printCert.issued_at).toLocaleDateString()} &bull; SHA-256: {printCert.payload_hash}
          </div>
        </div>
      )}

      {loading ? (
        <Skeleton />
      ) : certificates.length === 0 ? (
        <div className="no-print rounded-xl border border-slate-200 bg-white p-10 text-center space-y-2">
          <p className="font-semibold text-slate-800">
            <T>{'No certificates in your wallet yet'}</T>
          </p>
          <p className="text-sm text-slate-500">
            <T>{'Certificates issued to'}</T>{' '}
            <span className="font-mono">{studentEmail || studentSub}</span>{' '}
            <T>{'will appear here automatically.'}</T>
          </p>
        </div>
      ) : (
        <div className="no-print space-y-5">
          <Offline items={certificates.map((c) => [c.title, c.institute_name, c.certificate_code])} />
          {badges.length > 0 && (
            <div className="flex flex-wrap gap-2 items-center">
              <strong>Wallet badges</strong>
              {badges.map(([title, Icon]) => (
                <span
                  key={title}
                  className="flex items-center gap-2 bg-brand-50 text-brand-800 rounded-full px-3 py-2 text-xs font-bold"
                >
                  <Icon size={18} />
                  {title}
                </span>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            {['Gallery', 'List'].map((label, i) => (
              <button
                key={label}
                aria-pressed={grid === (i === 0)}
                className="rounded-full px-4 py-2 bg-white aria-pressed:bg-brand-700 aria-pressed:text-white font-bold text-sm"
                onClick={() => setGrid(i === 0)}
              >
                {label}
              </button>
            ))}
          </div>
          <CertificateFilters
            filters={filters}
            onChange={setFilters}
            count={visibleCertificates.length}
            total={certificates.length}
            placeholder="Search title, code or issuer"
          />
          {grid ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {visibleCertificates.map((cert) => (
                <button
                  key={cert.id}
                  className="tilt-card text-left rounded-3xl overflow-hidden bg-white border border-slate-200 hover:shadow-lg transition-shadow"
                  onClick={() => {
                    setGrid(false);
                    requestAnimationFrame(() => document.getElementById('record-' + cert.id)?.focus());
                  }}
                >
                  <div
                    className={
                      'relative overflow-hidden bg-linear-to-br from-indigo-950 p-6 text-white ' +
                      (cert.category === 'results'
                        ? 'to-teal-700'
                        : cert.category === 'club_role'
                          ? 'to-fuchsia-700'
                          : 'to-violet-700')
                    }
                  >
                    <Award size={140} className="absolute opacity-15 -right-5 -bottom-4" />
                    <span className="text-xs font-bold uppercase tracking-wider">
                      {cert.institute_name}
                    </span>
                    <h2 className="mt-8 text-2xl font-bold break-words">{cert.title}</h2>
                    <p className="mt-2 text-sm">{cert.certificate_code}</p>
                  </div>
                  <div className="p-4 flex justify-between text-sm font-bold">
                    <span className="capitalize">{certificateStatus(cert)}</span>
                    <span className="text-brand-700">Open details →</span>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            visibleCertificates.map((cert) => (
              <div
                key={cert.id}
                id={'record-' + cert.id}
                tabIndex={-1}
                className="scroll-mt-28 rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold uppercase tracking-wide text-brand-700">
                        {cert.institute_name}
                      </span>
                      <span className="font-mono text-xs rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                        {cert.certificate_code}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          certificateStatus(cert) === 'valid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        <T>
                          {certificateStatus(cert) === 'valid'
                            ? 'Valid'
                            : certificateStatus(cert) === 'expired'
                              ? 'Expired'
                              : 'Revoked'}
                        </T>
                      </span>
                    </div>
                    <h2 className="text-xl font-bold text-slate-900">{cert.title}</h2>
                    <Requests id={cert.id} />
                    <p className="text-sm text-slate-600">{cert.summary}</p>
                    <p className="text-xs text-slate-500">
                      {cert.expires_at && (
                        <>
                          <T>{'Expires'}</T> {new Date(cert.expires_at).toLocaleString()} ·{' '}
                        </>
                      )}
                      <T>{'Issued by'}</T> {cert.issuer_name} on{' '}
                      {new Date(cert.issued_at).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openShareBuilder(cert)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-800 cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <T>{'Share / QR Code'}</T>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePrintCertificate(cert)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <T>{'Print'}</T>
                    </button>
                    <button
                      className="rounded-lg bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-800"
                      onClick={async () => {
                        try {
                          const { downloadCertificate } = await import('@/lib/pdf');
                          await downloadCertificate({ ...cert, status: certificateStatus(cert) });
                        } catch {
                          setError('PDF export failed. Try Print instead.');
                        }
                      }}
                    >
                      <T>{'Download PDF'}</T>
                    </button>
                  </div>
                </div>

                {/* Fields */}
                <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-4">
                  {Object.entries(cert.fields || {}).map(([k, v]) => (
                    <div
                      key={k}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div className="text-slate-500 uppercase font-medium">{k}</div>
                      <div className="font-semibold text-slate-900 mt-0.5">{String(v)}</div>
                    </div>
                  ))}
                </div>

                {/* Selective Disclosure Share Builder */}
                {activeCertId === cert.id && (
                  <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-brand-950 flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4 text-brand-700" />
                        <T>{'Selective Disclosure — Choose what the employer sees'}</T>
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveCertId(null)}
                        className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        <T>{'Cancel'}</T>
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        <T>{'Share Link Label'}</T>
                      </label>
                      <input
                        value={shareLabel}
                        onChange={(e) => setShareLabel(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>

                    <label className="block text-sm">
                      <T>{'Link expiry (optional, local time)'}</T>
                      <input
                        type="datetime-local"
                        value={expiry}
                        onChange={(e) => setExpiry(e.target.value)}
                        className="mt-1 block max-w-full rounded-lg border border-slate-300 bg-white p-2"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={singleUse}
                        onChange={(e) => setSingleUse(e.target.checked)}
                      />
                      <T>{'Allow one verification only'}</T>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {Object.keys(cert.fields || {}).map((key) => {
                        const checked = selectedFields.includes(key);
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() =>
                              setSelectedFields(
                                checked
                                  ? selectedFields.filter((f) => f !== key)
                                  : [...selectedFields, key],
                              )
                            }
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                              checked
                                ? 'border-brand-600 bg-brand-700 text-white'
                                : 'border-slate-300 bg-white text-slate-600'
                            }`}
                          >
                            {checked ? (
                              <Eye className="h-3.5 w-3.5" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" />
                            )}
                            {key}: {checked ? String(cert.fields[key]) : 'Hidden'}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={creatingShare}
                      onClick={() => handleCreateShare(cert.id)}
                      className="rounded-lg bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800 cursor-pointer disabled:opacity-50"
                    >
                      <T>{creatingShare ? 'Generating...' : 'Generate Share Link & QR Code'}</T>
                    </button>
                  </div>
                )}

                {/* Existing Shares */}
                {cert.shares.length > 0 && (
                  <div className="border-t border-slate-100 pt-3 space-y-2">
                    <div className="text-xs font-semibold text-slate-600">
                      <T>{'Share Links ('}</T>
                      {cert.shares.length})
                    </div>
                    <div className="space-y-2">
                      {cert.shares.map((s) => (
                        <div
                          key={s.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-slate-900">{s.label}</span>
                            <span
                              className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                s.is_active
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              <T>
                                {s.consumed_at
                                  ? 'Used'
                                  : s.expires_at && Date.parse(s.expires_at) <= now
                                    ? 'Expired'
                                    : s.is_active
                                      ? 'Active'
                                      : 'Disabled'}
                              </T>
                            </span>
                            <div className="text-slate-500 mt-0.5">
                              {s.single_use && (
                                <p>
                                  <T>{'One-time verification'}</T>
                                </p>
                              )}
                              {s.expires_at && (
                                <p>
                                  <T>{'Expires'}</T> {new Date(s.expires_at).toLocaleString()}
                                </p>
                              )}
                              <details className="my-2">
                                <summary className="cursor-pointer text-brand-700">
                                  <T>{'Recent verification views'}</T>
                                </summary>
                                {s.recent_views?.length ? (
                                  s.recent_views.map((date, index) => (
                                    <p key={index}>{new Date(date).toLocaleString()}</p>
                                  ))
                                ) : (
                                  <T>No views yet</T>
                                )}
                              </details>
                              <T>{'Disclosed:'}</T>{' '}
                              {s.disclosed_fields.length > 0 ? (
                                s.disclosed_fields.join(', ')
                              ) : (
                                <T>Core metadata only (all custom fields hidden)</T>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openQrModal(s.share_token, s.label)}
                              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 hover:bg-slate-100 cursor-pointer"
                            >
                              <QrCode className="h-3.5 w-3.5" />
                              QR
                            </button>
                            <button
                              type="button"
                              onClick={() => copyShareUrl(s.share_token)}
                              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 hover:bg-slate-100 cursor-pointer"
                            >
                              {copiedToken === s.share_token ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-600" /> <T>{'Copied'}</T>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" /> <T>{'Copy'}</T>
                                </>
                              )}
                            </button>
                            {s.is_active &&
                              !s.single_use &&
                              !s.consumed_at &&
                              certificateStatus(cert) === 'valid' &&
                              (!s.expires_at || Date.parse(s.expires_at) > now) && (
                                <>
                                  <Connections id={s.id} />
                                  <button
                                    type="button"
                                    className="rounded-lg bg-[#0a66c2] px-3 py-2 font-bold text-white"
                                    onClick={() => {
                                      if (
                                        window.confirm(
                                          'Send the title, issuer, certificate ID and this verification link to LinkedIn? Anyone with the link can view the shared details. You can review the entry before saving.',
                                        )
                                      ) {
                                        window.open(
                                          linkedInUrl(cert, s.share_token, window.location.origin),
                                          '_blank',
                                          'noopener,noreferrer',
                                        );
                                      }
                                    }}
                                  >
                                    Add to LinkedIn
                                  </button>
                                </>
                              )}
                            <a
                              href={`/verify/${s.share_token}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 hover:bg-slate-100"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              <T>{'Open'}</T>
                            </a>
                            <button
                              type="button"
                              disabled={!!s.consumed_at}
                              onClick={() => toggleShare(s)}
                              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              <T>{s.consumed_at ? 'Used' : s.is_active ? 'Disable' : 'Enable'}</T>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* QR Modal */}
      {qrDataUrl && qrShareUrl && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => {
            setQrDataUrl(null);
            setQrShareUrl(null);
          }}
        >
          <div
            className="max-h-[90dvh] overflow-y-auto w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-slate-900">{qrTitle}</h3>
            <p className="text-xs text-slate-500">
              <T>
                {'Scan this QR code with any camera to verify authenticity &amp; revocation status.'}
              </T>
            </p>
            <img
              src={qrDataUrl}
              alt="Certificate verification QR code"
              className="mx-auto rounded-lg border border-slate-200 p-2"
            />
            <div className="rounded-lg bg-slate-100 p-2 text-[11px] font-mono text-slate-700 break-all">
              {qrShareUrl}
            </div>
            <a
              href={qrDataUrl}
              download="certtrust-verification.png"
              className="block rounded-lg bg-brand-700 py-3 text-sm font-semibold text-white hover:bg-brand-800"
            >
              <T>{'Download QR code'}</T>
            </a>
            <button
              type="button"
              onClick={() => {
                setQrDataUrl(null);
                setQrShareUrl(null);
              }}
              className="w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              <T>{'Close'}</T>
            </button>
          </div>
        </div>
      )}
    </Workspace>
  );
}
