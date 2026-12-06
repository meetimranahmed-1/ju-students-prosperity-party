'use client';

import { useState } from 'react';
import {
  FileUp,
  FileText,
  Trash2,
  Pencil,
  Plus,
  Eye,
  Save,
  X,
  CheckCircle2,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { proposalFormSchema } from '@/lib/validation';
import { ProposalCard } from '@/components/shared/ProposalCard';
import { hydrateProposalAsset } from '@/lib/queries';
import {
  normalizeStorageReference,
  SIGNED_URL_EXPIRY_SECONDS,
} from '@/lib/storage-assets';
import {
  PROPOSAL_CATEGORIES,
  type Proposal,
  type ProposalCategory,
  type ProposalWorkflowStatus,
} from '@/lib/types';

interface ProposalCMSProps {
  proposals: Proposal[];
  onProposalsChange: (proposals: Proposal[]) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function ProposalCMS({
  proposals,
  onProposalsChange,
  onNotify,
}: ProposalCMSProps) {
  const supabase = createClient();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ProposalCategory>('Educational');
  const [body, setBody] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Learn More');
  const [ctaUrl, setCtaUrl] = useState('');
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfFilename, setPdfFilename] = useState<string | null>(null);
  const [pdfSizeBytes, setPdfSizeBytes] = useState<number | null>(null);
  const [status, setStatus] = useState<ProposalWorkflowStatus>('DRAFT');

  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function resetEditor() {
    setEditingId(null);
    setTitle('');
    setCategory('Educational');
    setBody('');
    setCtaLabel('Learn More');
    setCtaUrl('');
    setPdfUrl(null);
    setPdfFilename(null);
    setPdfSizeBytes(null);
    setStatus('DRAFT');
    setErrors({});
  }

  function loadForEdit(proposal: Proposal) {
    setEditingId(proposal.id);
    setTitle(proposal.title);
    setCategory(proposal.category);
    setBody(proposal.body);
    setCtaLabel(proposal.cta_label || 'Learn More');
    setCtaUrl(proposal.cta_url || '');
    setPdfUrl(proposal.pdf_url);
    setPdfFilename(proposal.pdf_filename);
    setPdfSizeBytes(null);
    setStatus(proposal.status);
    setErrors({});
  }

  async function handlePdfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      onNotify('error', 'Only PDF files are supported.');
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      onNotify('error', 'PDF must be 20 MB or smaller.');
      return;
    }

    setUploadingPdf(true);
    const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${Date.now()}-${sanitizedName}`;

    const { error: uploadError } = await supabase.storage
      .from('educational-pdfs')
      .upload(storagePath, file, {
        contentType: 'application/pdf',
        upsert: false,
      });

    if (uploadError) {
      setUploadingPdf(false);
      onNotify('error', `PDF upload failed: ${uploadError.message}`);
      return;
    }

    const { data: signedUrlData, error: signedUrlError } = await supabase.storage
      .from('educational-pdfs')
      .createSignedUrl(storagePath, SIGNED_URL_EXPIRY_SECONDS);

    if (signedUrlError) {
      const { error: cleanupError } = await supabase.storage
        .from('educational-pdfs')
        .remove([storagePath]);
      setUploadingPdf(false);
      onNotify(
        'error',
        cleanupError
          ? `Could not create a preview URL or remove the uploaded file: ${cleanupError.message}`
          : `Could not create a preview URL: ${signedUrlError.message}`
      );
      return;
    }

    setUploadingPdf(false);
    setPdfUrl(signedUrlData.signedUrl);
    setPdfFilename(file.name);
    setPdfSizeBytes(file.size);
    onNotify('success', `Uploaded "${file.name}" to Supabase Storage.`);
  }

  function formatFileSize(bytes: number | null): string {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  async function handleSaveProposal(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});

    const parsed = proposalFormSchema.safeParse({
      title,
      category,
      body,
      cta_label: ctaLabel,
      cta_url: ctaUrl,
      status,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'general');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setSaving(true);

    const payload = {
      title: parsed.data.title,
      category: parsed.data.category,
      body: parsed.data.body,
      cta_label: parsed.data.cta_label,
      cta_url: parsed.data.cta_url,
      pdf_url: normalizeStorageReference(pdfUrl, 'educational-pdfs'),
      pdf_filename: pdfFilename,
      status: parsed.data.status,
    };

    if (editingId) {
      const { data, error } = await supabase
        .from('proposals')
        .update(payload)
        .eq('id', editingId)
        .select()
        .single();

      setSaving(false);

      if (error) {
        onNotify('error', `Could not update proposal: ${error.message}`);
        return;
      }

      const saved = await hydrateProposalAsset(supabase, data as Proposal);
      onProposalsChange(proposals.map((p) => (p.id === editingId ? saved : p)));
      onNotify('success', `Updated "${parsed.data.title}".`);
      resetEditor();
    } else {
      const { data, error } = await supabase
        .from('proposals')
        .insert(payload)
        .select()
        .single();

      setSaving(false);

      if (error) {
        onNotify('error', `Could not create proposal: ${error.message}`);
        return;
      }

      onProposalsChange([
        await hydrateProposalAsset(supabase, data as Proposal),
        ...proposals,
      ]);
      onNotify(
        'success',
        `Created "${parsed.data.title}" (${parsed.data.status.toLowerCase()}).`
      );
      resetEditor();
    }
  }

  async function handleToggleStatus(proposal: Proposal) {
    const nextStatus: ProposalWorkflowStatus =
      proposal.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';

    const { data, error } = await supabase
      .from('proposals')
      .update({ status: nextStatus })
      .eq('id', proposal.id)
      .select()
      .single();

    if (error) {
      onNotify('error', `Failed to update status: ${error.message}`);
      return;
    }

    const saved = await hydrateProposalAsset(supabase, data as Proposal);
    onProposalsChange(proposals.map((p) => (p.id === proposal.id ? saved : p)));
    onNotify(
      'success',
      `"${proposal.title}" is now ${nextStatus.toLowerCase()}.`
    );
  }

  async function handleDeleteProposal(proposal: Proposal) {
    const confirmed = window.confirm(`Delete "${proposal.title}"?`);
    if (!confirmed) return;

    const { error } = await supabase
      .from('proposals')
      .delete()
      .eq('id', proposal.id);

    if (error) {
      onNotify('error', `Delete failed: ${error.message}`);
      return;
    }

    onProposalsChange(proposals.filter((p) => p.id !== proposal.id));
    if (editingId === proposal.id) resetEditor();
    onNotify('success', `Deleted "${proposal.title}".`);
  }

  return (
    <section className="space-y-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            No-Code Proposal & Educational PDF CMS
          </h2>
          <p className="text-sm text-slate-500">
            Author campus proposals, upload study guides or policy PDFs, and
            preview the exact student card before publishing.
          </p>
        </div>

        {editingId && (
          <button
            type="button"
            onClick={resetEditor}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" />
            New Proposal
          </button>
        )}
      </div>

      {/* Side-by-Side Editor + Live Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Visual Editor */}
        <form
          onSubmit={handleSaveProposal}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              {editingId ? 'Edit Proposal' : 'Create New Proposal / PDF'}
            </h3>

            {/* Draft / Published Toggle Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={status === 'PUBLISHED'}
              onClick={() =>
                setStatus((s) => (s === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED'))
              }
              className="inline-flex items-center gap-2.5 text-xs font-semibold"
            >
              <span
                className={
                  status === 'DRAFT' ? 'text-slate-900' : 'text-slate-400'
                }
              >
                Draft
              </span>
              <span
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
                  status === 'PUBLISHED' ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                    status === 'PUBLISHED' ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </span>
              <span
                className={
                  status === 'PUBLISHED'
                    ? 'text-emerald-700'
                    : 'text-slate-400'
                }
              >
                Published
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="2026 Engineering Study Guide & Lab Policy"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.title && (
                <p className="mt-1 text-xs text-rose-600">{errors.title}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Category Tag
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProposalCategory)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {PROPOSAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Description / Body
            </label>
            <textarea
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Describe the initiative, event schedule, or educational resource for students..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {errors.body && (
              <p className="mt-1 text-xs text-rose-600">{errors.body}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Call-to-Action Label
              </label>
              <input
                type="text"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="Learn More"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Call-to-Action URL (Optional)
              </label>
              <input
                type="url"
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="https://example.edu.et/details"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.cta_url && (
                <p className="mt-1 text-xs text-rose-600">{errors.cta_url}</p>
              )}
            </div>
          </div>

          {/* PDF Upload */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Educational PDF Upload (Supabase Storage)
            </label>

            {pdfUrl && pdfFilename ? (
              <div className="mt-1.5 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <FileText className="h-5 w-5 text-emerald-600" />
                  <div>
                    <p className="font-semibold text-emerald-950">
                      {pdfFilename}
                    </p>
                    <p className="text-emerald-700">
                      {pdfSizeBytes
                        ? `${formatFileSize(pdfSizeBytes)} • `
                        : ''}
                      Ready on public CDN
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-white px-2.5 py-1 font-semibold text-emerald-700 shadow-sm hover:bg-emerald-100"
                  >
                    Preview
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setPdfUrl(null);
                      setPdfFilename(null);
                      setPdfSizeBytes(null);
                    }}
                    className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-rose-600"
                    title="Remove PDF"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <label className="mt-1.5 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-5 text-xs font-semibold text-slate-600 transition hover:border-indigo-400 hover:bg-indigo-50/40">
                <FileUp className="h-4 w-4 text-indigo-600" />
                {uploadingPdf
                  ? 'Uploading PDF to Storage...'
                  : 'Click to upload a .pdf file (max 20 MB)'}
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  disabled={uploadingPdf}
                  onChange={handlePdfUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            {editingId && (
              <button
                type="button"
                onClick={resetEditor}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel Edit
              </button>
            )}
            <button
              type="submit"
              disabled={saving || uploadingPdf}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving
                ? 'Saving...'
                : editingId
                ? 'Update Proposal'
                : status === 'PUBLISHED'
                ? 'Publish Proposal'
                : 'Save as Draft'}
            </button>
          </div>
        </form>

        {/* Side-by-Side Live Preview */}
        <div className="space-y-3 lg:col-span-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Eye className="h-4 w-4 text-indigo-600" />
            Live Member Portal Card Preview
          </div>
          <ProposalCard
            showStatusBadge
            proposal={{
              title: title || '2026 Engineering Study Guide & Lab Policy',
              category,
              body:
                body ||
                'Preview how your announcement, category badge, CTA button, and educational PDF download will look to students.',
              cta_label: ctaLabel || 'Learn More',
              cta_url: ctaUrl || null,
              pdf_url: pdfUrl,
              pdf_filename: pdfFilename,
              status,
              created_at: new Date().toISOString(),
            }}
          />
        </div>
      </div>

      {/* Existing Proposals List */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-sm font-bold text-slate-900">
            All Proposals & Educational PDFs ({proposals.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          {proposals.length === 0 ? (
            <p className="px-5 py-10 text-center text-xs text-slate-500">
              No proposals created yet. Use the editor above to publish your
              first announcement or study PDF.
            </p>
          ) : (
            proposals.map((proposal) => (
              <div
                key={proposal.id}
                className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {proposal.category}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        proposal.status === 'PUBLISHED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {proposal.status === 'PUBLISHED' && (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {proposal.status}
                    </span>
                    {proposal.pdf_filename && (
                      <span className="inline-flex items-center gap-1 text-xs text-indigo-600">
                        <FileText className="h-3.5 w-3.5" />
                        {proposal.pdf_filename}
                      </span>
                    )}
                  </div>
                  <p className="font-semibold text-slate-900">
                    {proposal.title}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(proposal)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {proposal.status === 'PUBLISHED'
                      ? 'Move to Draft'
                      : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => loadForEdit(proposal)}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                    title="Edit proposal"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProposal(proposal)}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                    title="Delete proposal"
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
