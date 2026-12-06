import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AdminProfile,
  Announcement,
  AuditLog,
  BroadcastLog,
  EducationalResource,
  KpiStats,
  Member,
  Proposal,
} from './types';
import { signStorageReference } from './storage-assets';

export async function hydrateAnnouncementAssets(
  supabase: SupabaseClient,
  announcement: Announcement
): Promise<Announcement> {
  const [image_url, attachment_url] = await Promise.all([
    signStorageReference(supabase, 'announcement-media', announcement.image_url),
    signStorageReference(supabase, 'announcement-media', announcement.attachment_url),
  ]);
  return { ...announcement, image_url, attachment_url };
}

export async function hydrateResourceAsset(
  supabase: SupabaseClient,
  resource: EducationalResource
): Promise<EducationalResource> {
  return {
    ...resource,
    pdf_url:
      (await signStorageReference(
        supabase,
        'educational-pdfs',
        resource.pdf_url
      )) ?? resource.pdf_url,
  };
}

export async function hydrateProposalAsset(
  supabase: SupabaseClient,
  proposal: Proposal
): Promise<Proposal> {
  return {
    ...proposal,
    pdf_url: await signStorageReference(
      supabase,
      'educational-pdfs',
      proposal.pdf_url
    ),
  };
}

export async function fetchPublishedAnnouncements(
  supabase: SupabaseClient
): Promise<Announcement[]> {
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .eq('status', 'PUBLISHED')
    .order('published_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false });

  if (error) return [];
  return Promise.all(
    ((data ?? []) as Announcement[]).map((announcement) =>
      hydrateAnnouncementAssets(supabase, announcement)
    )
  );
}

export async function fetchAnnouncementById(
  supabase: SupabaseClient,
  id: string
): Promise<Announcement | null> {
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .eq('id', id)
    .eq('status', 'PUBLISHED')
    .maybeSingle();

  if (error || !data) return null;
  return hydrateAnnouncementAssets(supabase, data as Announcement);
}

export async function fetchPublishedResources(
  supabase: SupabaseClient
): Promise<EducationalResource[]> {
  const { data, error } = await supabase
    .from('educational_resources')
    .select('*')
    .eq('status', 'PUBLISHED')
    .order('published_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false });

  if (error) return [];
  return Promise.all(
    ((data ?? []) as EducationalResource[]).map((resource) =>
      hydrateResourceAsset(supabase, resource)
    )
  );
}

export async function fetchAllAnnouncements(
  supabase: SupabaseClient
): Promise<Announcement[]> {
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(`Failed to load announcements: ${error.message}`);
  return Promise.all(
    ((data ?? []) as Announcement[]).map((announcement) =>
      hydrateAnnouncementAssets(supabase, announcement)
    )
  );
}

export async function fetchAllResources(
  supabase: SupabaseClient
): Promise<EducationalResource[]> {
  const { data, error } = await supabase
    .from('educational_resources')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(`Failed to load educational resources: ${error.message}`);
  return Promise.all(
    ((data ?? []) as EducationalResource[]).map((resource) =>
      hydrateResourceAsset(supabase, resource)
    )
  );
}

export async function fetchAllProposals(
  supabase: SupabaseClient
): Promise<Proposal[]> {
  const { data, error } = await supabase
    .from('proposals')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(`Failed to load proposals: ${error.message}`);
  return Promise.all(
    ((data ?? []) as Proposal[]).map((proposal) =>
      hydrateProposalAsset(supabase, proposal)
    )
  );
}

export async function fetchAllMembers(
  supabase: SupabaseClient
): Promise<Member[]> {
  const { data, error } = await supabase
    .from('members')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(`Failed to load members: ${error.message}`);
  return (data ?? []) as Member[];
}

export async function fetchBroadcastLogs(
  supabase: SupabaseClient
): Promise<BroadcastLog[]> {
  const { data, error } = await supabase
    .from('broadcast_logs')
    .select('*')
    .order('dispatched_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(`Failed to load broadcast logs: ${error.message}`);
  return (data ?? []) as BroadcastLog[];
}

export async function fetchAuditLogs(
  supabase: SupabaseClient
): Promise<AuditLog[]> {
  const { data, error } = await supabase
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) return [];
  return (data ?? []) as AuditLog[];
}

export async function fetchAdminProfiles(
  supabase: SupabaseClient
): Promise<AdminProfile[]> {
  const { data, error } = await supabase
    .from('admin_profiles')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) return [];
  return (data ?? []) as AdminProfile[];
}

export async function logAdminAudit(
  supabase: SupabaseClient,
  params: {
    action: string;
    entity_type: string;
    entity_id?: string | null;
    details?: Record<string, unknown>;
  }
) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;

  await supabase.from('audit_logs').insert({
    actor_id: user.id,
    actor_email: user.email ?? null,
    action: params.action,
    entity_type: params.entity_type,
    entity_id: params.entity_id ?? null,
    details: params.details ?? {},
  });
}

export function computeKpiStats(
  members: Member[],
  announcements: Announcement[],
  resources: EducationalResource[],
  proposals: Proposal[],
  logs: BroadcastLog[]
): KpiStats {
  const approved = members.filter((m) => m.status === 'APPROVED');
  const pending = members.filter((m) => m.status === 'PENDING');
  const rejected = members.filter((m) => m.status === 'REJECTED');
  const departments = new Set(approved.map((m) => m.department.trim()).filter(Boolean));

  return {
    totalRequests: members.length,
    approvedMembers: approved.length,
    pendingMembers: pending.length,
    rejectedMembers: rejected.length,
    activeDepartments: departments.size,
    publishedAnnouncements: announcements.filter((a) => a.status === 'PUBLISHED').length,
    publishedResources: resources.filter((r) => r.status === 'PUBLISHED').length,
    totalProposals: proposals.length,
    publishedProposals: proposals.filter((p) => p.status === 'PUBLISHED').length,
    broadcastPreparations: logs.length,
  };
}
