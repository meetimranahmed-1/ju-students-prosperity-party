import {
  FileText,
  Download,
  ExternalLink,
  Calendar,
  BookOpen,
  Megaphone,
  Wrench,
  Lightbulb,
  ShieldCheck,
} from 'lucide-react';
import type { Proposal, ProposalCategory } from '@/lib/types';

const CATEGORY_STYLES: Record<
  ProposalCategory,
  { badge: string; icon: typeof FileText }
> = {
  Policy: {
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: ShieldCheck,
  },
  Event: {
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: Calendar,
  },
  Equipment: {
    badge: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    icon: Wrench,
  },
  Initiative: {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: Lightbulb,
  },
  Educational: {
    badge: 'bg-violet-50 text-violet-700 border-violet-200',
    icon: BookOpen,
  },
};

interface ProposalCardProps {
  proposal: Pick<
    Proposal,
    | 'title'
    | 'category'
    | 'body'
    | 'cta_label'
    | 'cta_url'
    | 'pdf_url'
    | 'pdf_filename'
    | 'created_at'
  > & { status?: Proposal['status'] };
  showStatusBadge?: boolean;
}

export function ProposalCard({
  proposal,
  showStatusBadge = false,
}: ProposalCardProps) {
  const style = CATEGORY_STYLES[proposal.category] ?? {
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: Megaphone,
  };
  const CategoryIcon = style.icon;

  const formattedDate = proposal.created_at
    ? new Date(proposal.created_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Just now';

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-200 hover:shadow-md">
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}
          >
            <CategoryIcon className="h-3.5 w-3.5" />
            {proposal.category}
          </span>

          <div className="flex items-center gap-2">
            {showStatusBadge && proposal.status && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  proposal.status === 'PUBLISHED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {proposal.status === 'PUBLISHED' ? 'Published' : 'Draft'}
              </span>
            )}
            <time className="text-xs font-medium text-slate-400">
              {formattedDate}
            </time>
          </div>
        </div>

        <h3 className="text-lg font-bold tracking-tight text-slate-900">
          {proposal.title || 'Untitled Proposal'}
        </h3>

        <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-600">
          {proposal.body ||
            'Your proposal description and key student updates will appear here.'}
        </p>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
        {proposal.pdf_url && (
          <a
            href={proposal.pdf_url}
            target="_blank"
            rel="noopener noreferrer"
            download={proposal.pdf_filename || undefined}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Download className="h-4 w-4" />
            Download Educational PDF
          </a>
        )}

        {proposal.cta_url ? (
          <a
            href={proposal.cta_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
          >
            {proposal.cta_label || 'Learn More'}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        ) : (
          proposal.cta_label &&
          !proposal.pdf_url && (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-600">
              {proposal.cta_label}
            </span>
          )
        )}

        {proposal.pdf_filename && (
          <span className="ml-auto inline-flex items-center gap-1 text-xs text-slate-400">
            <FileText className="h-3.5 w-3.5" />
            <span className="max-w-[140px] truncate">
              {proposal.pdf_filename}
            </span>
          </span>
        )}
      </div>
    </article>
  );
}
