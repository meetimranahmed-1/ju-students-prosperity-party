'use client';

import { useState } from 'react';
import {
  BookOpen,
  FileUp,
  FileText,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { educationalResourceSchema } from '@/lib/validation';
import { hydrateResourceAsset, logAdminAudit } from '@/lib/queries';
import {
  normalizeStorageReference,
  SIGNED_URL_EXPIRY_SECONDS,
} from '@/lib/storage-assets';
import type { ContentStatus, EducationalResource } from '@/lib/types';

interface EducationalResourcesCMSProps {
  resources: EducationalResource[];
  onResourcesChange: (items: EducationalResource[]) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function EducationalResourcesCMS({
  resources,
  onResourcesChange,
  onNotify,
}: EducationalResourcesCMSProps) {
  const supabase = createClient();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Educational');
  const [description, setDescription] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfFilename, setPdfFilename] = useState('');
  const [status, setStatus] = useState<ContentStatus>('DRAFT');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handlePdfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (
      file.type !== 'application/pdf' &&
      !file.name.toLowerCase().endsWith('.pdf')
    ) {
      onNotify('error', 'Only PDF files are permitted.');
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      onNotify('error', 'PDF must be 20 MB or smaller.');
      return;
    }

    setUploading(true);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `resources/${Date.now()}-${safeName}`;

    const { error } = await supabase.storage
      .from('educational-pdfs')
      .upload(storagePath, file, {
        contentType: 'application/pdf',
        upsert: false,
      });

    if (error) {
      setUploading(false);
      onNotify('error', `Upload failed: ${error.message}`);
      return;
    }

    const { data, error: signedUrlError } = await supabase.storage
      .from('educational-pdfs')
      .createSignedUrl(storagePath, SIGNED_URL_EXPIRY_SECONDS);

    if (signedUrlError) {
      const { error: cleanupError } = await supabase.storage
        .from('educational-pdfs')
        .remove([storagePath]);
      setUploading(false);
      onNotify(
        'error',
        cleanupError
          ? `Could not create a preview URL or remove the uploaded file: ${cleanupError.message}`
          : `Could not create a preview URL: ${signedUrlError.message}`
      );
      return;
    }

    setUploading(false);
    setPdfUrl(data.signedUrl);
    setPdfFilename(file.name);
    onNotify('success', `Uploaded "${file.name}".`);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!pdfUrl || !pdfFilename) {
      onNotify('error', 'Please upload a PDF file first.');
      return;
    }

    const parsed = educationalResourceSchema.safeParse({
      title,
      category,
      description,
      status,
    });

    if (!parsed.success) {
      onNotify('error', parsed.error.issues[0]?.message || 'Check fields.');
      return;
    }

    setSaving(true);
    const { data, error } = await supabase
      .from('educational_resources')
      .insert({
        title: parsed.data.title,
        category: parsed.data.category,
        description: parsed.data.description,
        pdf_url:
          normalizeStorageReference(pdfUrl, 'educational-pdfs') ?? pdfUrl,
        pdf_filename: pdfFilename,
        status: parsed.data.status,
        published_at:
          parsed.data.status === 'PUBLISHED' ? new Date().toISOString() : null,
      })
      .select()
      .single();

    setSaving(false);

    if (error) {
      onNotify('error', error.message);
      return;
    }

    onResourcesChange([
      await hydrateResourceAsset(supabase, data as EducationalResource),
      ...resources,
    ]);
    await logAdminAudit(supabase, {
      action: 'CREATE_RESOURCE',
      entity_type: 'educational_resources',
      entity_id: (data as EducationalResource).id,
      details: { title: parsed.data.title, status: parsed.data.status },
    });
    onNotify('success', `Saved "${parsed.data.title}".`);
    setTitle('');
    setDescription('');
    setPdfUrl('');
    setPdfFilename('');
    setStatus('DRAFT');
  }

  async function handleToggle(item: EducationalResource) {
    const next: ContentStatus =
      item.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';

    const { data, error } = await supabase
      .from('educational_resources')
      .update({
        status: next,
        published_at:
          next === 'PUBLISHED'
            ? item.published_at || new Date().toISOString()
            : item.published_at,
      })
      .eq('id', item.id)
      .select()
      .single();

    if (error) {
      onNotify('error', error.message);
      return;
    }

    const saved = await hydrateResourceAsset(
      supabase,
      data as EducationalResource
    );
    onResourcesChange(
      resources.map((r) => (r.id === item.id ? saved : r))
    );
    await logAdminAudit(supabase, {
      action: next === 'PUBLISHED' ? 'PUBLISH_RESOURCE' : 'UNPUBLISH_RESOURCE',
      entity_type: 'educational_resources',
      entity_id: item.id,
      details: { title: item.title },
    });
    onNotify('success', `"${item.title}" is now ${next.toLowerCase()}.`);
  }

  async function handleDelete(item: EducationalResource) {
    if (!window.confirm(`Delete educational resource "${item.title}"?`)) return;

    const { error } = await supabase
      .from('educational_resources')
      .delete()
      .eq('id', item.id);

    if (error) {
      onNotify('error', error.message);
      return;
    }

    onResourcesChange(resources.filter((r) => r.id !== item.id));
    await logAdminAudit(supabase, {
      action: 'DELETE_RESOURCE',
      entity_type: 'educational_resources',
      entity_id: item.id,
      details: { title: item.title },
    });
    onNotify('success', `Deleted "${item.title}".`);
  }

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          Educational Resource Management
        </h2>
        <p className="text-sm text-slate-500">
          Upload verified study PDFs to Supabase Storage. Only published
          resources appear on the public portal.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Resource Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Construction Materials Study Guide"
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="Educational">Educational</option>
              <option value="Engineering">Engineering</option>
              <option value="Policy">Policy</option>
              <option value="Civic">Civic</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
            Description
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Summarize what students will learn from this PDF..."
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            {pdfUrl ? (
              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs">
                <span className="flex items-center gap-2 font-semibold text-emerald-900">
                  <FileText className="h-4 w-4 text-emerald-700" />
                  {pdfFilename}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPdfUrl('');
                    setPdfFilename('');
                  }}
                  className="text-slate-500 hover:text-rose-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700 hover:border-emerald-500">
                <FileUp className="h-4 w-4 text-emerald-700" />
                {uploading ? 'Uploading PDF...' : 'Upload PDF (max 20 MB)'}
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  disabled={uploading}
                  onChange={handlePdfUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ContentStatus)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
          >
            <option value="DRAFT">Draft (Private)</option>
            <option value="PUBLISHED">Published (Public)</option>
          </select>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || uploading}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Resource'}
          </button>
        </div>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          <BookOpen className="h-4 w-4 text-emerald-700" />
          <h3 className="text-sm font-bold text-slate-900">
            Uploaded Educational PDFs ({resources.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          {resources.length === 0 ? (
            <p className="px-5 py-10 text-center text-xs text-slate-500">
              No educational resources uploaded yet.
            </p>
          ) : (
            resources.map((res) => (
              <div
                key={res.id}
                className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {res.category}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        res.status === 'PUBLISHED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {res.status}
                    </span>
                  </div>
                  <p className="mt-1 font-semibold text-slate-900">
                    {res.title}
                  </p>
                  <p className="text-xs text-slate-500">{res.pdf_filename}</p>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={res.pdf_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Preview
                  </a>
                  <button
                    type="button"
                    onClick={() => handleToggle(res)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {res.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(res)}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
