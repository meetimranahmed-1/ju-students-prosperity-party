'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Clock,
  Users,
  Megaphone,
  FileText,
  Send,
  BookOpen,
  Globe,
  Settings,
  LogOut,
  ExternalLink,
  Menu,
  X,
  ShieldCheck,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { computeKpiStats } from '@/lib/queries';
import { KpiCards } from '@/components/admin/KpiCards';
import { MemberDirectory } from '@/components/admin/MemberDirectory';
import { AnnouncementsCMS } from '@/components/admin/AnnouncementsCMS';
import { ProposalCMS } from '@/components/admin/ProposalCMS';
import { BroadcastCenter } from '@/components/admin/BroadcastCenter';
import { EducationalResourcesCMS } from '@/components/admin/EducationalResourcesCMS';
import { ToastBanner, type ToastMessage } from '@/components/ui/ToastBanner';
import type {
  AdminProfile,
  Announcement,
  AuditLog,
  BroadcastLog,
  EducationalResource,
  Member,
  Proposal,
} from '@/lib/types';

type AdminTab =
  | 'overview'
  | 'requests'
  | 'directory'
  | 'announcements'
  | 'proposals'
  | 'broadcast'
  | 'resources'
  | 'preview'
  | 'settings';

interface AdminDashboardShellProps {
  adminEmail: string;
  initialMembers: Member[];
  initialAnnouncements: Announcement[];
  initialResources: EducationalResource[];
  initialProposals: Proposal[];
  initialLogs: BroadcastLog[];
  initialAuditLogs: AuditLog[];
  initialAdminProfiles: AdminProfile[];
}

export function AdminDashboardShell({
  adminEmail,
  initialMembers,
  initialAnnouncements,
  initialResources,
  initialProposals,
  initialLogs,
  initialAuditLogs,
  initialAdminProfiles,
}: AdminDashboardShellProps) {
  const router = useRouter();
  const supabase = createClient();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [members, setMembers] = useState<Member[]>(initialMembers);
  const [announcements, setAnnouncements] =
    useState<Announcement[]>(initialAnnouncements);
  const [resources, setResources] =
    useState<EducationalResource[]>(initialResources);
  const [proposals, setProposals] = useState<Proposal[]>(initialProposals);
  const [logs, setLogs] = useState<BroadcastLog[]>(initialLogs);
  const [auditLogs] = useState<AuditLog[]>(initialAuditLogs);
  const [adminProfiles] = useState<AdminProfile[]>(initialAdminProfiles);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const kpiStats = useMemo(
    () =>
      computeKpiStats(members, announcements, resources, proposals, logs),
    [members, announcements, resources, proposals, logs]
  );

  function notify(type: 'success' | 'error', message: string) {
    setToast({ id: String(Date.now()), type, message });
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  const navItems: {
    id: AdminTab;
    label: string;
    icon: typeof Users;
    badge?: number;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'requests',
      label: 'Membership Requests',
      icon: Clock,
      badge: kpiStats.pendingMembers > 0 ? kpiStats.pendingMembers : undefined,
    },
    { id: 'directory', label: 'Member Directory', icon: Users },
    { id: 'announcements', label: 'Announcements', icon: Megaphone },
    { id: 'proposals', label: 'Proposals', icon: FileText },
    { id: 'broadcast', label: 'Broadcast Center', icon: Send },
    { id: 'resources', label: 'Educational Resources', icon: BookOpen },
    { id: 'preview', label: 'Public Website Preview', icon: Globe },
    { id: 'settings', label: 'Settings & Audit', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-72 shrink-0 flex-col justify-between border-r border-slate-200 bg-white p-5 lg:flex">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2">
            <img
              src="/images/prosperity-logo.png"
              alt="Prosperity Party Emblem"
              className="h-10 w-10 rounded-full border border-slate-200 bg-white object-contain p-0.5"
            />
            <div>
              <p className="text-sm font-bold text-slate-900">
                JU Prosperity Admin
              </p>
              <p className="text-xs text-slate-500">Protected Management</p>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map(({ id, label, icon: Icon, badge }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                    active
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {label}
                  </span>
                  {badge !== undefined && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-slate-200 pt-4">
          <Link
            href="/"
            target="_blank"
            className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <span>Open Public Website</span>
            <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
          </Link>

          <p className="truncate px-2 text-xs font-medium text-slate-500">
            {adminEmail}
          </p>

          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/images/prosperity-logo.png"
              alt="Prosperity Party Emblem"
              className="h-9 w-9 rounded-full border border-slate-200 bg-white object-contain"
            />
            <span className="text-sm font-bold text-slate-900">
              JU Prosperity Admin
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMobileNavOpen((o) => !o)}
            className="rounded-lg border border-slate-200 p-2 text-slate-600"
            aria-label="Toggle admin navigation"
          >
            {mobileNavOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>

        {mobileNavOpen && (
          <div className="mt-3 space-y-1 border-t border-slate-100 pt-3">
            {navItems.map(({ id, label, icon: Icon, badge }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  setMobileNavOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold ${
                  activeTab === id
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'text-slate-600'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon className="h-4 w-4" />
                  {label}
                </span>
                {badge !== undefined && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
                    {badge}
                  </span>
                )}
              </button>
            ))}
            <div className="flex items-center justify-between border-t border-slate-100 pt-2">
              <Link href="/" className="text-xs font-semibold text-emerald-700">
                Public Site
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="text-xs font-semibold text-rose-600"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-8">
          <KpiCards stats={kpiStats} />

          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-base font-bold text-slate-900">
                    Pending Membership Requests ({kpiStats.pendingMembers})
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Review and verify new student applications.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('requests')}
                    className="mt-4 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    Open Membership Requests
                  </button>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-base font-bold text-slate-900">
                    Recent Broadcast Preparations ({logs.length})
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Only approved members receive prepared SMS and email
                    batches.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('broadcast')}
                    className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Open Broadcast Center
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'requests' && (
            <MemberDirectory
              key="requests-queue"
              members={members}
              defaultStatusTab="PENDING"
              onMembersChange={setMembers}
              onNotify={notify}
            />
          )}

          {activeTab === 'directory' && (
            <MemberDirectory
              key="full-directory"
              members={members}
              defaultStatusTab="APPROVED"
              onMembersChange={setMembers}
              onNotify={notify}
            />
          )}

          {activeTab === 'announcements' && (
            <AnnouncementsCMS
              announcements={announcements}
              onAnnouncementsChange={setAnnouncements}
              onNotify={notify}
            />
          )}

          {activeTab === 'proposals' && (
            <ProposalCMS
              proposals={proposals}
              onProposalsChange={setProposals}
              onNotify={notify}
            />
          )}

          {activeTab === 'broadcast' && (
            <BroadcastCenter
              members={members}
              announcements={announcements}
              logs={logs}
              onLogsChange={setLogs}
              onNotify={notify}
            />
          )}

          {activeTab === 'resources' && (
            <EducationalResourcesCMS
              resources={resources}
              onResourcesChange={setResources}
              onNotify={notify}
            />
          )}

          {activeTab === 'preview' && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    Public Website Preview
                  </h2>
                  <p className="text-sm text-slate-500">
                    Live embedded view of the public website as visitors see it.
                  </p>
                </div>
                <Link
                  href="/"
                  target="_blank"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  Open Full Tab
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <iframe
                  src="/"
                  title="Public Website Preview"
                  className="h-[75vh] w-full"
                />
              </div>
            </section>
          )}

          {activeTab === 'settings' && (
            <section className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-5 w-5 text-emerald-700" />
                  <h2 className="text-lg font-bold text-slate-900">
                    Administrator Profiles &amp; Security Settings
                  </h2>
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  Signed in as <strong>{adminEmail}</strong>. Database Row
                  Level Security (RLS) restricts all member PII, proposals, and
                  audit logs to authenticated administrators.
                </p>

                {adminProfiles.length > 0 && (
                  <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {adminProfiles.map((ap) => (
                      <div
                        key={ap.id}
                        className="flex items-center justify-between px-4 py-3 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">
                            {ap.full_name}
                          </p>
                          <p className="text-slate-500">{ap.email}</p>
                        </div>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                          {ap.role}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h3 className="text-sm font-bold text-slate-900">
                    Administrative Audit History ({auditLogs.length})
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                    <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Timestamp</th>
                        <th className="px-5 py-3">Actor</th>
                        <th className="px-5 py-3">Action</th>
                        <th className="px-5 py-3">Entity</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {auditLogs.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="px-5 py-8 text-center text-slate-500"
                          >
                            No administrative audit events recorded yet.
                          </td>
                        </tr>
                      ) : (
                        auditLogs.map((log) => (
                          <tr key={log.id}>
                            <td className="whitespace-nowrap px-5 py-3 text-slate-500">
                              {new Date(log.created_at).toLocaleString()}
                            </td>
                            <td className="px-5 py-3 text-slate-700">
                              {log.actor_email || 'Admin'}
                            </td>
                            <td className="px-5 py-3 font-semibold text-slate-900">
                              {log.action}
                            </td>
                            <td className="px-5 py-3 text-slate-600">
                              {log.entity_type}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
