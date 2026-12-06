export type MemberStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type ContentStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export type ProposalCategory =
  | 'Policy'
  | 'Event'
  | 'Equipment'
  | 'Initiative'
  | 'Educational';

export type ProposalWorkflowStatus =
  | 'DRAFT'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'ARCHIVED';

export type BroadcastChannel = 'SMS' | 'EMAIL' | 'BOTH';

export const EXACT_DEPARTMENTS = [
  'Architecture and Urban Planning',
  'Civil Engineering',
  'Hydraulics and Water Resources Engineering (HWRE)',
  'Water Supply and Environmental Engineering (WSEE)',
  'Computer Science (CS)',
  'Information Science (IS)',
  'Information Technology (IT)',
  'Software Engineering',
  'Electrical and Computer Engineering (ECE)',
  'Mechanical Engineering',
  'Material Science and Engineering',
  'Biomedical Engineering',
  'Chemical Engineering',
  'Aviation Science and Aerospace Engineering',
] as const;

export type DepartmentOption = (typeof EXACT_DEPARTMENTS)[number];

export const PROPOSAL_CATEGORIES: ProposalCategory[] = [
  'Policy',
  'Event',
  'Equipment',
  'Initiative',
  'Educational',
];

export const ANNOUNCEMENT_CATEGORIES = [
  'General',
  'Policy',
  'Event',
  'Community',
  'Academic',
  'Leadership',
] as const;

export interface Member {
  id: string;
  full_name: string;
  department: string;
  phone: string;
  email: string;
  telegram_username: string | null;
  status: MemberStatus;
  consent_given: boolean;
  consent_at: string | null;
  created_at: string;
  updated_at?: string;
}

export interface Announcement {
  id: string;
  title: string;
  category: string;
  description: string;
  image_url: string | null;
  attachment_url: string | null;
  attachment_filename: string | null;
  external_reference: string | null;
  status: ContentStatus;
  published_at: string | null;
  created_at: string;
  updated_at?: string;
}

export interface EducationalResource {
  id: string;
  title: string;
  category: string;
  description: string;
  pdf_url: string;
  pdf_filename: string;
  status: ContentStatus;
  published_at: string | null;
  created_at: string;
  updated_at?: string;
}

export interface Proposal {
  id: string;
  title: string;
  category: ProposalCategory;
  body: string;
  cta_label: string;
  cta_url: string | null;
  pdf_url: string | null;
  pdf_filename: string | null;
  status: ProposalWorkflowStatus;
  created_at: string;
  updated_at?: string;
}

export interface BroadcastLog {
  id: string;
  channel: BroadcastChannel;
  target_audience: string;
  recipient_count: number;
  batch_count: number;
  message_snippet: string;
  prepared_by?: string | null;
  dispatched_at: string;
}

export interface AdminProfile {
  id: string;
  email: string;
  telegram_username: string | null;
  full_name: string;
  role: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface KpiStats {
  totalRequests: number;
  approvedMembers: number;
  pendingMembers: number;
  rejectedMembers: number;
  activeDepartments: number;
  publishedAnnouncements: number;
  publishedResources: number;
  totalProposals: number;
  publishedProposals: number;
  broadcastPreparations: number;
}
