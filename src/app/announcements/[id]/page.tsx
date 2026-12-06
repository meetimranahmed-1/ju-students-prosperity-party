import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, Download, ExternalLink, Tag } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { fetchAnnouncementById } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function AnnouncementDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = await createClient();
  const announcement = await fetchAnnouncementById(supabase, params.id);

  if (!announcement) {
    notFound();
  }

  const publishedDate = announcement.published_at || announcement.created_at;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/#announcements"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-emerald-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Announcements
          </Link>
          <span className="text-xs font-semibold text-slate-500">
            JU Students Prosperity Party
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          {announcement.image_url && (
            <div className="max-h-96 w-full overflow-hidden bg-slate-100">
              <img
                src={announcement.image_url}
                alt={announcement.title}
                className="h-full w-full object-cover"
              />
            </div>
          )}

          <div className="space-y-6 p-6 sm:p-10">
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-800">
                <Tag className="h-3.5 w-3.5" />
                {announcement.category}
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <Calendar className="h-3.5 w-3.5" />
                {new Date(publishedDate).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </span>
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {announcement.title}
            </h1>

            <div className="whitespace-pre-line text-base leading-relaxed text-slate-700">
              {announcement.description}
            </div>

            {(announcement.attachment_url || announcement.external_reference) && (
              <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-6">
                {announcement.attachment_url && (
                  <a
                    href={announcement.attachment_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={announcement.attachment_filename || undefined}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <Download className="h-4 w-4" />
                    {announcement.attachment_filename || 'Download Attachment'}
                  </a>
                )}

                {announcement.external_reference && (
                  <a
                    href={announcement.external_reference}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Official Reference
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>
        </article>
      </main>
    </div>
  );
}
