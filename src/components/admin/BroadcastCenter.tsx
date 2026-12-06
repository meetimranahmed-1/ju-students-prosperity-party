'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Send,
  Smartphone,
  Mail,
  Copy,
  Link2,
  Users,
  History,
  CheckCircle2,
  ExternalLink,
  Info,
  UserCheck,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { logAdminAudit } from '@/lib/queries';
import {
  buildMailtoBatches,
  buildSmsBatches,
  detectDeviceOS,
  SMS_CARRIER_BATCH_SIZE,
  type DeviceOS,
} from '@/lib/broadcast';
import { formatEthiopianPhoneDisplay } from '@/lib/phone';
import type {
  Announcement,
  BroadcastChannel,
  BroadcastLog,
  Member,
} from '@/lib/types';

interface BroadcastCenterProps {
  members: Member[];
  announcements: Announcement[];
  logs: BroadcastLog[];
  onLogsChange: (logs: BroadcastLog[]) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function BroadcastCenter({
  members,
  announcements,
  logs,
  onLogsChange,
  onNotify,
}: BroadcastCenterProps) {
  const supabase = createClient();

  const [targetAudience, setTargetAudience] = useState<string>('All Members');
  const [channel, setChannel] = useState<BroadcastChannel>('BOTH');
  const [subject, setSubject] = useState(
    'JU Students Prosperity Party — Announcement'
  );
  const [message, setMessage] = useState('');
  const [selectedAnnId, setSelectedAnnId] = useState('');
  const [detectedOS, setDetectedOS] = useState<DeviceOS>('desktop');
  const [logging, setLogging] = useState(false);
  const [serverSending, setServerSending] = useState(false);
  const [serverReport, setServerReport] = useState<{
    totalRecipients: number;
    smsSent: number;
    smsFailed: number;
    emailSent: number;
    emailFailed: number;
    errors: string[];
  } | null>(null);
  const [sentIndividualIds, setSentIndividualIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setDetectedOS(detectDeviceOS());
  }, []);

  const approvedMembers = useMemo(
    () => members.filter((m) => m.status === 'APPROVED'),
    [members]
  );

  const departments = useMemo(() => {
    const set = new Set(
      approvedMembers.map((m) => m.department.trim()).filter(Boolean)
    );
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [approvedMembers]);

  const resolvedRecipients = useMemo(() => {
    if (targetAudience === 'All Members') return approvedMembers;
    return approvedMembers.filter((m) => m.department === targetAudience);
  }, [approvedMembers, targetAudience]);

  const publishedAnnouncements = useMemo(
    () => announcements.filter((a) => a.status === 'PUBLISHED'),
    [announcements]
  );

  const smsBatches = useMemo(() => {
    const phones = resolvedRecipients.map((m) => m.phone);
    return buildSmsBatches(phones, message, detectedOS, SMS_CARRIER_BATCH_SIZE);
  }, [resolvedRecipients, message, detectedOS]);

  const mailtoBatches = useMemo(() => {
    const emails = resolvedRecipients.map((m) => m.email);
    return buildMailtoBatches(emails, subject, message);
  }, [resolvedRecipients, subject, message]);

  function handleInsertAnnouncementLink(annId: string) {
    setSelectedAnnId(annId);
    if (!annId) return;
    const item = publishedAnnouncements.find((a) => a.id === annId);
    if (!item) return;

    const origin =
      typeof window !== 'undefined' ? window.location.origin : '';
    const linkTarget = `${origin}/announcements/${item.id}`;
    setMessage((prev) => `${prev.trim()}\n\n${item.title}: ${linkTarget}`.trim());
    onNotify('success', `Inserted link for "${item.title}".`);
  }

  async function recordBroadcastPreparation(
    dispatchedChannel: BroadcastChannel,
    recipientCount: number,
    batchCount: number
  ) {
    setLogging(true);
    const snippet =
      message.trim().slice(0, 140) ||
      subject.trim().slice(0, 140) ||
      '(Empty message)';

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from('broadcast_logs')
      .insert({
        channel: dispatchedChannel,
        target_audience: targetAudience,
        recipient_count: recipientCount,
        batch_count: Math.max(1, batchCount),
        message_snippet: snippet,
        prepared_by: user?.id ?? null,
      })
      .select()
      .single();

    setLogging(false);

    if (error) {
      onNotify('error', `Preparation log failed: ${error.message}`);
      return;
    }

    onLogsChange([data as BroadcastLog, ...logs]);
    await logAdminAudit(supabase, {
      action: 'PREPARE_BROADCAST',
      entity_type: 'broadcast_logs',
      entity_id: (data as BroadcastLog).id,
      details: {
        channel: dispatchedChannel,
        target_audience: targetAudience,
        recipient_count: recipientCount,
      },
    });
  }

  async function handleServerAutoBroadcast() {
    if (!message.trim()) {
      onNotify('error', 'Enter a message before sending.');
      return;
    }
    if (resolvedRecipients.length === 0) {
      onNotify('error', 'No approved members found for this audience.');
      return;
    }

    setServerSending(true);
    setServerReport(null);
    try {
      const res = await fetch('/api/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetAudience,
          channel,
          subject,
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify('error', data.error || 'Server broadcast failed.');
        return;
      }
      setServerReport({
        totalRecipients: data.totalRecipients,
        smsSent: data.smsSent,
        smsFailed: data.smsFailed,
        emailSent: data.emailSent,
        emailFailed: data.emailFailed,
        errors: data.errors || [],
      });
      if (data.log) {
        onLogsChange([data.log as BroadcastLog, ...logs]);
      }
      onNotify(
        'success',
        `Server broadcast finished: ${data.smsSent} individual SMS, ${data.emailSent} individual emails sent.`
      );
    } catch {
      onNotify('error', 'Network error while calling /api/broadcast.');
    } finally {
      setServerSending(false);
    }
  }

  async function handleOneClickAllBroadcast() {
    if (!message.trim()) {
      onNotify('error', 'Enter a message before sending.');
      return;
    }
    if (resolvedRecipients.length === 0) {
      onNotify('error', 'No approved members found for this audience.');
      return;
    }

    const batchCount =
      channel === 'SMS'
        ? smsBatches.length
        : channel === 'EMAIL'
        ? mailtoBatches.length
        : Math.max(smsBatches.length, mailtoBatches.length);

    await recordBroadcastPreparation(
      channel,
      resolvedRecipients.length,
      batchCount
    );

    if (channel === 'SMS' && smsBatches[0]) {
      window.location.href = smsBatches[0].uri;
    } else if (channel === 'EMAIL' && mailtoBatches[0]) {
      window.location.href = mailtoBatches[0].uri;
    } else if (channel === 'BOTH' && smsBatches[0]) {
      window.location.href = smsBatches[0].uri;
    }

    onNotify(
      'success',
      `One-click ${channel} handoff opened for ${resolvedRecipients.length} approved members and logged.`
    );
  }

  async function handleLaunchSmsBatch(uri: string, batchIndex: number) {
    if (!message.trim()) {
      onNotify('error', 'Write a message before launching SMS.');
      return;
    }
    await recordBroadcastPreparation(
      'SMS',
      resolvedRecipients.length,
      smsBatches.length
    );
    window.location.href = uri;
    onNotify(
      'success',
      `Opened SMS Batch ${batchIndex} in native app for sending.`
    );
  }

  async function handleLaunchMailtoBatch(uri: string, batchIndex: number) {
    if (!message.trim() && !subject.trim()) {
      onNotify('error', 'Enter an email subject or body first.');
      return;
    }
    await recordBroadcastPreparation(
      'EMAIL',
      resolvedRecipients.length,
      mailtoBatches.length
    );
    window.location.href = uri;
    onNotify(
      'success',
      `Opened Email Batch ${batchIndex} (BCC) in native mail client.`
    );
  }

  function buildIndividualSmsUri(phone: string) {
    const sep = detectedOS === 'ios' ? '&' : '?';
    return `sms:${phone}${sep}body=${encodeURIComponent(message)}`;
  }

  function buildIndividualMailtoUri(email: string) {
    return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(message)}`;
  }

  async function handleIndividualSend(
    member: Member,
    mode: 'SMS' | 'EMAIL'
  ) {
    if (!message.trim()) {
      onNotify('error', 'Write a message first.');
      return;
    }
    setSentIndividualIds((prev) => ({
      ...prev,
      [`${member.id}-${mode}`]: true,
    }));
    await recordBroadcastPreparation(mode, 1, 1);
    window.location.href =
      mode === 'SMS'
        ? buildIndividualSmsUri(member.phone)
        : buildIndividualMailtoUri(member.email);
    onNotify(
      'success',
      `Opened individual ${mode} for ${member.full_name}.`
    );
  }

  async function copyToClipboard(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      onNotify('success', `${label} copied to clipboard.`);
    } catch {
      onNotify('error', 'Clipboard access was blocked by the browser.');
    }
  }

  const showSms = channel === 'SMS' || channel === 'BOTH';
  const showEmail = channel === 'EMAIL' || channel === 'BOTH';

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Broadcast Center (One-Click Batch &amp; Individual Send)
        </h2>
        <p className="text-sm text-slate-500">
          Send to all approved members in one click (15-number SMS batches &amp;
          BCC email), or send 1-on-1 SMS, Email, and Telegram DMs individually.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <p>
          <strong>Zero-Cost Native Handoff:</strong> Native <code>sms:</code>{' '}
          and <code>mailto:</code> links open your device&apos;s SMS or Email
          app pre-filled so you can tap Send with zero gateway fees. Use{' '}
          <strong>One-Click Batch</strong> for fast group sending, or{' '}
          <strong>Individual Send</strong> below to message each member 1-on-1.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Composer */}
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Target Audience
              </label>
              <select
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800"
              >
                <option value="All Members">
                  All Approved Members ({approvedMembers.length})
                </option>
                {departments.map((dept) => {
                  const count = approvedMembers.filter(
                    (m) => m.department === dept
                  ).length;
                  return (
                    <option key={dept} value={dept}>
                      {dept} ({count})
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Delivery Channel
              </label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as BroadcastChannel)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800"
              >
                <option value="BOTH">Both SMS &amp; Email</option>
                <option value="SMS">Phone SMS (Native App)</option>
                <option value="EMAIL">Email (Native Mail Client)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-100 bg-emerald-50/70 px-4 py-2.5 text-xs">
            <span className="inline-flex items-center gap-2 font-semibold text-emerald-950">
              <Users className="h-4 w-4 text-emerald-700" />
              Resolved Audience: {resolvedRecipients.length} approved{' '}
              {resolvedRecipients.length === 1 ? 'member' : 'members'}
            </span>
            <span className="text-emerald-800">
              OS Format:{' '}
              <select
                value={detectedOS}
                onChange={(e) => setDetectedOS(e.target.value as DeviceOS)}
                className="rounded-md border border-emerald-200 bg-white px-2 py-0.5 text-xs font-semibold text-emerald-950"
                aria-label="OS separator format"
              >
                <option value="android">Android (?body=)</option>
                <option value="ios">iOS (&amp;body=)</option>
                <option value="desktop">Desktop (?body=)</option>
              </select>
            </span>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <Link2 className="h-3.5 w-3.5 text-emerald-700" />
              Insert Published Announcement Link (Optional)
            </label>
            <select
              value={selectedAnnId}
              onChange={(e) => handleInsertAnnouncementLink(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700"
            >
              <option value="">Select a published announcement...</option>
              {publishedAnnouncements.map((a) => (
                <option key={a.id} value={a.id}>
                  [{a.category}] {a.title}
                </option>
              ))}
            </select>
          </div>

          {showEmail && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Email Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Message
              </label>
              <span className="text-xs text-slate-400">
                {message.length} characters
              </span>
            </div>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your announcement for approved members..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <button
              type="button"
              disabled={!message.trim()}
              onClick={() => copyToClipboard(message, 'Message')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy Message
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={serverSending || resolvedRecipients.length === 0}
                onClick={handleServerAutoBroadcast}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 sm:text-sm"
              >
                <Send className="h-4 w-4" />
                {serverSending
                  ? 'Sending Individually...'
                  : `Auto-Send Individually (Server API · ${resolvedRecipients.length})`}
              </button>
              <button
                type="button"
                disabled={logging || resolvedRecipients.length === 0}
                onClick={handleOneClickAllBroadcast}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-50 sm:text-sm"
              >
                <Smartphone className="h-4 w-4" />
                Native Handoff (Free · {resolvedRecipients.length})
              </button>
            </div>
          </div>

          {serverReport && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs text-indigo-950">
              <p className="font-bold">
                Server-Side Individual Delivery Summary ({serverReport.totalRecipients} approved members)
              </p>
              <p className="mt-1">
                SMS sent: <strong>{serverReport.smsSent}</strong> (failed: {serverReport.smsFailed}) · Emails sent:{' '}
                <strong>{serverReport.emailSent}</strong> (failed: {serverReport.emailFailed})
              </p>
              {serverReport.errors.length > 0 && (
                <p className="mt-1 text-rose-700">{serverReport.errors[0]}</p>
              )}
            </div>
          )}
        </div>

        {/* Batch Launchers */}
        <div className="space-y-5 lg:col-span-5">
          {showSms && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
                    <Smartphone className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      SMS Batches (Max 15 / batch)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Ethio telecom &amp; Safaricom safe limits
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {smsBatches.length}{' '}
                  {smsBatches.length === 1 ? 'batch' : 'batches'}
                </span>
              </div>

              {smsBatches.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">
                  No approved members in this audience.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {smsBatches.map((batch) => (
                    <div
                      key={batch.batchIndex}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          Batch {batch.batchIndex} ({batch.start}–{batch.end})
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              copyToClipboard(
                                batch.phones.join(', '),
                                `Batch ${batch.batchIndex} phone numbers`
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            Copy
                          </button>
                          <button
                            type="button"
                            disabled={logging}
                            onClick={() =>
                              handleLaunchSmsBatch(batch.uri, batch.batchIndex)
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                          >
                            <Send className="h-3.5 w-3.5" />
                            Send Batch {batch.batchIndex}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {showEmail && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="rounded-lg bg-sky-50 p-2 text-sky-700">
                    <Mail className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Email BCC Batches
                    </h3>
                    <p className="text-xs text-slate-500">
                      Protects member email privacy
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={resolvedRecipients.length === 0}
                  onClick={() =>
                    copyToClipboard(
                      resolvedRecipients.map((m) => m.email).join(', '),
                      'All BCC emails'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  <Copy className="h-3 w-3" />
                  Copy All BCC
                </button>
              </div>

              {mailtoBatches.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">
                  No approved emails in this audience.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {mailtoBatches.map((batch) => (
                    <div
                      key={batch.batchIndex}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                    >
                      <span className="text-xs font-semibold text-slate-700">
                        Email Batch {batch.batchIndex} ({batch.start}–
                        {batch.end})
                      </span>
                      <button
                        type="button"
                        disabled={logging}
                        onClick={() =>
                          handleLaunchMailtoBatch(batch.uri, batch.batchIndex)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Send Email Batch
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Individual Per-Member Send Queue (1-on-1 SMS, Email & Telegram) */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-emerald-700" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Send Individually to Each Approved Member ({resolvedRecipients.length})
              </h3>
              <p className="text-xs text-slate-500">
                Opens a private 1-on-1 SMS, Email, or Telegram message directly
                to that member.
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Member</th>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3">Phone &amp; Email</th>
                <th className="px-5 py-3">Telegram</th>
                <th className="px-5 py-3 text-right">Individual Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {resolvedRecipients.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-8 text-center text-slate-500"
                  >
                    No approved members match this audience.
                  </td>
                </tr>
              ) : (
                resolvedRecipients.map((member) => {
                  const smsSent = sentIndividualIds[`${member.id}-SMS`];
                  const emailSent = sentIndividualIds[`${member.id}-EMAIL`];
                  const tgHandle = member.telegram_username
                    ? member.telegram_username.replace(/^@+/, '')
                    : null;
                  return (
                    <tr key={member.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {member.full_name}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {member.department}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-800">
                          {formatEthiopianPhoneDisplay(member.phone)}
                        </div>
                        <div className="text-slate-500">{member.email}</div>
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-sky-600">
                        {member.telegram_username || '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleIndividualSend(member, 'SMS')}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold transition ${
                              smsSent
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-emerald-700 text-white hover:bg-emerald-800'
                            }`}
                          >
                            <Smartphone className="h-3.5 w-3.5" />
                            {smsSent ? 'SMS Opened ✓' : 'Send SMS'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleIndividualSend(member, 'EMAIL')
                            }
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold transition ${
                              emailSent
                                ? 'bg-slate-200 text-slate-800'
                                : 'bg-slate-900 text-white hover:bg-slate-800'
                            }`}
                          >
                            <Mail className="h-3.5 w-3.5" />
                            {emailSent ? 'Email Opened ✓' : 'Send Email'}
                          </button>
                          {tgHandle && (
                            <a
                              href={`https://t.me/${tgHandle}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1.5 font-semibold text-white hover:bg-sky-600"
                            >
                              <Send className="h-3.5 w-3.5" />
                              Telegram
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Broadcast Preparation History */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-bold text-slate-900">
              Broadcast Preparation History
            </h3>
          </div>
          <span className="text-xs text-slate-400">
            Latest {logs.length} preparations
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Prepared At</th>
                <th className="px-5 py-3">Channel</th>
                <th className="px-5 py-3">Audience</th>
                <th className="px-5 py-3">Recipients</th>
                <th className="px-5 py-3">Message Snippet</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-xs text-slate-500"
                  >
                    No broadcasts prepared yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500">
                      {new Date(log.dispatched_at).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        {log.channel}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium text-slate-800">
                      {log.target_audience}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {log.recipient_count} ({log.batch_count}{' '}
                      {log.batch_count === 1 ? 'batch' : 'batches'})
                    </td>
                    <td className="max-w-md truncate px-5 py-3.5 text-xs text-slate-600">
                      {log.message_snippet}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
