import {
  Users,
  Megaphone,
  FileCheck2,
  Clock,
  BookOpen,
  FileText,
  XCircle,
} from 'lucide-react';
import type { KpiStats } from '@/lib/types';

interface KpiCardsProps {
  stats: KpiStats;
}

export function KpiCards({ stats }: KpiCardsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Approved Members
          </span>
          <div className="rounded-xl bg-emerald-50 p-2 text-emerald-700">
            <Users className="h-5 w-5" />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-3xl font-bold text-slate-900">
            {stats.approvedMembers}
          </p>
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
              <Clock className="h-3 w-3" />
              {stats.pendingMembers} Pending
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
              <XCircle className="h-3 w-3" />
              {stats.rejectedMembers}
            </span>
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {stats.totalRequests} total requests • {stats.activeDepartments}{' '}
          active departments
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Published Announcements
          </span>
          <div className="rounded-xl bg-sky-50 p-2 text-sky-600">
            <Megaphone className="h-5 w-5" />
          </div>
        </div>
        <p className="mt-3 text-3xl font-bold text-slate-900">
          {stats.publishedAnnouncements}
        </p>
        <p className="mt-2 text-xs text-slate-500">
          {stats.broadcastPreparations} broadcast preparations logged
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Educational PDFs
          </span>
          <div className="rounded-xl bg-violet-50 p-2 text-violet-600">
            <BookOpen className="h-5 w-5" />
          </div>
        </div>
        <p className="mt-3 text-3xl font-bold text-slate-900">
          {stats.publishedResources}
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Publicly available study resources
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Proposals
          </span>
          <div className="rounded-xl bg-amber-50 p-2 text-amber-700">
            <FileText className="h-5 w-5" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <p className="text-3xl font-bold text-slate-900">
            {stats.totalProposals}
          </p>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
            <FileCheck2 className="h-3 w-3" />
            {stats.publishedProposals} Published
          </span>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Private unless explicitly published
        </p>
      </div>
    </div>
  );
}
