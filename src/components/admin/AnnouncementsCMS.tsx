'use client';

import { useState } from 'react';
import {
  Megaphone,
  Save,
  Pencil,
  Trash2,
  ImagePlus,
  Paperclip,
  Plus,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { announcementFormSchema } from '@/lib/validation';
import { hydrateAnnouncementAssets, logAdminAudit } from '@/lib/queries';
import {
  normalizeStorageReference,
  SIGNED_URL_EXPIRY_SECONDS,
} from '@/lib/storage-assets';
import {
  ANNOUNCEMENT_CATEGORIES,
  type Announcement,
  type ContentStatus,
} from '@/lib/types';

interface AnnouncementsCMSProps {
  announcements: Announcement[];
  onAnnouncementsChange: (items: Announcement[]) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function AnnouncementsCMS({
  announcements,
  onAnnouncementsChange,
  onNotify,
}: AnnouncementsCMSProps) {
  const supabase = createClient();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('General');
  const [description, setDescription] = useState('');
  const [externalRef, setExternalRef] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);
  const [attachmentFilename, setAttachmentFilename] = useState<string | null>(null);
  const [status, setStatus] = useState<ContentStatus>('DRAFT');
  const [publishedAt, setPublishedAt] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setCategory('General');
    setDescription('');
    setExternalRef('');
    setImageUrl(null);
    setAttachmentUrl(null);
    setAttachmentFilename(null);
    setStatus('DRAFT');
    setPublishedAt('');
    setErrors({});
  }

  function loadForEdit(item: Announcement) {
    setEditingId(item.id);
    setTitle(item.title);
    setCategory(item.category);
    setDescription(item.description);
    setExternalRef(item.external_reference || '');
    setImageUrl(item.image_url);
    setAttachmentUrl(item.attachment_url);
    setAttachmentFilename(item.attachment_filename);
    setStatus(item.status);
    setPublishedAt(item.published_at ? item.published_at.slice(0, 10) : '');
    setErrors({});
  }

  async function handleMediaUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'image' | 'attachment'
  ) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      onNotify('error', 'File must be 10 MB or smaller.');
      return;
    }

    setUploading(true);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${kind}s/${Date.now()}-${safeName}`;

    const { error } = await supabase.storage
      .from('announcement-media')
      .upload(path, file, { contentType: file.type, upsert: false });

    if (error) {
      setUploading(false);
      onNotify('error', `Upload failed: ${error.message}`);
      return;
    }

    const { data, error: signedUrlError } = await supabase.storage
      .from('announcement-media')
      .createSignedUrl(path, SIGNED_URL_EXPIRY_SECONDS);

    if (signedUrlError) {
      const { error: cleanupError } = await supabase.storage
        .from('announcement-media')
        .remove([path]);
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
    if (kind === 'image') {
      setImageUrl(data.signedUrl);
      onNotify('success', 'Image uploaded.');
    } else {
      setAttachmentUrl(data.signedUrl);
      setAttachmentFilename(file.name);
      onNotify('success', `Attached "${file.name}".`);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});

    const parsed = announcementFormSchema.safeParse({
      title,
      category,
      description,
      external_reference: externalRef,
      status,
      published_at: publishedAt || null,
    });

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'general');
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }

    setSaving(true);
    const resolvedPubDate =
      parsed.data.status === 'PUBLISHED'
        ? parsed.data.published_at
          ? new Date(parsed.data.published_at).toISOString()
          : new Date().toISOString()
        : parsed.data.published_at
        ? new Date(parsed.data.published_at).toISOString()
        : null;

    const payload = {
      title: parsed.data.title,
      category: parsed.data.category,
      description: parsed.data.description,
      external_reference: parsed.data.external_reference,
      image_url: normalizeStorageReference(imageUrl, 'announcement-media'),
      attachment_url: normalizeStorageReference(
        attachmentUrl,
        'announcement-media'
      ),
      attachment_filename: attachmentFilename,
      status: parsed.data.status,
      published_at: resolvedPubDate,
      updated_at: new Date().toISOString(),
    };

    if (editingId) {
      const { data, error } = await supabase
        .from('announcements')
        .update(payload)
        .eq('id', editingId)
        .select()
        .single();

      setSaving(false);
      if (error) {
        onNotify('error', `Update failed: ${error.message}`);
        return;
      }

      const saved = await hydrateAnnouncementAssets(
        supabase,
        data as Announcement
      );
      onAnnouncementsChange(
        announcements.map((a) => (a.id === editingId ? saved : a))
      );
      await logAdminAudit(supabase, {
        action: 'UPDATE_ANNOUNCEMENT',
        entity_type: 'announcements',
        entity_id: editingId,
        details: { title: parsed.data.title, status: parsed.data.status },
      });
      onNotify('success', `Updated "${parsed.data.title}".`);
      resetForm();
    } else {
      const { data, error } = await supabase
        .from('announcements')
        .insert(payload)
        .select()
        .single();

      setSaving(false);
      if (error) {
        onNotify('error', `Create failed: ${error.message}`);
        return;
      }

      const saved = await hydrateAnnouncementAssets(
        supabase,
        data as Announcement
      );
      onAnnouncementsChange([saved, ...announcements]);
      await logAdminAudit(supabase, {
        action: 'CREATE_ANNOUNCEMENT',
        entity_type: 'announcements',
        entity_id: (data as Announcement).id,
        details: { title: parsed.data.title, status: parsed.data.status },
      });
      onNotify('success', `Saved "${parsed.data.title}".`);
      resetForm();
    }
  }

  async function handleTogglePublish(item: Announcement) {
    const nextStatus: ContentStatus =
      item.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    const { data, error } = await supabase
      .from('announcements')
      .update({
        status: nextStatus,
        published_at:
          nextStatus === 'PUBLISHED'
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

    const saved = await hydrateAnnouncementAssets(
      supabase,
      data as Announcement
    );
    onAnnouncementsChange(
      announcements.map((a) => (a.id === item.id ? saved : a))
    );
    await logAdminAudit(supabase, {
      action: nextStatus === 'PUBLISHED' ? 'PUBLISH_ANNOUNCEMENT' : 'UNPUBLISH_ANNOUNCEMENT',
      entity_type: 'announcements',
      entity_id: item.id,
      details: { title: item.title },
    });
    onNotify('success', `"${item.title}" is now ${nextStatus.toLowerCase()}.`);
  }

  async function handleDelete(item: Announcement) {
    if (!window.confirm(`Delete announcement "${item.title}"?`)) return;
    const { error } = await supabase
      .from('announcements')
      .delete()
      .eq('id', item.id);

    if (error) {
      onNotify('error', error.message);
      return;
    }

    onAnnouncementsChange(announcements.filter((a) => a.id !== item.id));
    await logAdminAudit(supabase, {
      action: 'DELETE_ANNOUNCEMENT',
      entity_type: 'announcements',
      entity_id: item.id,
      details: { title: item.title },
    });
    if (editingId === item.id) resetForm();
    onNotify('success', `Deleted "${item.title}".`);
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Announcements &amp; News CMS
          </h2>
          <p className="text-sm text-slate-500">
            Only published announcements appear on the public website.
          </p>
        </div>
        {editingId && (
          <button
            type="button"
            onClick={resetForm}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700"
          >
            <Plus className="h-4 w-4" /> New Announcement
          </button>
        )}
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Announcement headline"
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            {errors.title && (
              <p className="mt-1 text-xs text-rose-600">{errors.title}</p>
            )}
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
              {ANNOUNCEMENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
            Description
          </label>
          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Write the full announcement..."
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
          />
          {errors.description && (
            <p className="mt-1 text-xs text-rose-600">{errors.description}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Publication Date
            </label>
            <input
              type="date"
              value={publishedAt}
              onChange={(e) => setPublishedAt(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              External Reference URL
            </label>
            <input
              type="url"
              value={externalRef}
              onChange={(e) => setExternalRef(e.target.value)}
              placeholder="https://www.aaprosperityparty.gov.et/"
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            {errors.external_reference && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.external_reference}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ContentStatus)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="DRAFT">Draft (Private)</option>
              <option value="PUBLISHED">Published (Public)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-500">
            <ImagePlus className="h-4 w-4 text-emerald-700" />
            {imageUrl ? 'Replace Cover Image' : 'Upload Cover Image'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={uploading}
              onChange={(e) => handleMediaUpload(e, 'image')}
              className="hidden"
            />
          </label>
          {imageUrl && (
            <button
              type="button"
              onClick={() => setImageUrl(null)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600"
            >
              <X className="h-3.5 w-3.5" /> Remove Image
            </button>
          )}

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-500">
            <Paperclip className="h-4 w-4 text-emerald-700" />
            {attachmentFilename || 'Attach Document (PDF)'}
            <input
              type="file"
              accept="application/pdf,.pdf"
              disabled={uploading}
              onChange={(e) => handleMediaUpload(e, 'attachment')}
              className="hidden"
            />
          </label>
          {attachmentUrl && (
            <button
              type="button"
              onClick={() => {
                setAttachmentUrl(null);
                setAttachmentFilename(null);
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600"
            >
              <X className="h-3.5 w-3.5" /> Remove Attachment
            </button>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saving || uploading}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving
              ? 'Saving...'
              : editingId
              ? 'Update Announcement'
              : 'Save Announcement'}
          </button>
        </div>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          <Megaphone className="h-4 w-4 text-emerald-700" />
          <h3 className="text-sm font-bold text-slate-900">
            All Announcements ({announcements.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          {announcements.length === 0 ? (
            <p className="px-5 py-10 text-center text-xs text-slate-500">
              No announcements created yet.
            </p>
          ) : (
            announcements.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {item.category}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        item.status === 'PUBLISHED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-1 font-semibold text-slate-900">
                    {item.title}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(item)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {item.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => loadForEdit(item)}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
                    title="Edit"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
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
