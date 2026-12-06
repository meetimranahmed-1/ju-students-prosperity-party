import { redirect } from 'next/navigation';
import {
  fetchAdminProfiles,
  fetchAllAnnouncements,
  fetchAllMembers,
  fetchAllProposals,
  fetchAllResources,
  fetchAuditLogs,
  fetchBroadcastLogs,
} from '@/lib/queries';
import { AdminDashboardShell } from '@/components/admin/AdminDashboardShell';
import {
  AdminAuthorizationError,
  requireAdmin,
} from '@/lib/auth/require-admin';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  let authorization: Awaited<ReturnType<typeof requireAdmin>>;
  try {
    authorization = await requireAdmin();
  } catch (error) {
    if (error instanceof AdminAuthorizationError) {
      redirect(error.status === 401 ? '/login' : '/');
    }
    throw error;
  }
  const { supabase, user } = authorization;

  const [
    members,
    announcements,
    resources,
    proposals,
    logs,
    auditLogs,
    adminProfiles,
  ] = await Promise.all([
    fetchAllMembers(supabase),
    fetchAllAnnouncements(supabase),
    fetchAllResources(supabase),
    fetchAllProposals(supabase),
    fetchBroadcastLogs(supabase),
    fetchAuditLogs(supabase),
    fetchAdminProfiles(supabase),
  ]);

  return (
    <AdminDashboardShell
      adminEmail={user.email ?? 'Admin'}
      initialMembers={members}
      initialAnnouncements={announcements}
      initialResources={resources}
      initialProposals={proposals}
      initialLogs={logs}
      initialAuditLogs={auditLogs}
      initialAdminProfiles={adminProfiles}
    />
  );
}
