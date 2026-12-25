'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { convertImageFileToWebP } from '@/lib/image-utils';
import type { Advertisement } from '@/types';
import {
  Megaphone,
  Plus,
  Edit2,
  Trash2,
  X,
  Upload,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Eye,
  EyeOff,
} from 'lucide-react';

interface FormState {
  title: string;
  subtitle: string;
  altText: string;
  linkUrl: string;
  buttonText: string;
  imageUrl: string;
  isActive: boolean;
  startDate: string;
  endDate: string;
  order: number;
}

const EMPTY_FORM: FormState = {
  title: '',
  subtitle: '',
  altText: '',
  linkUrl: '',
  buttonText: '',
  imageUrl: '',
  isActive: true,
  startDate: '',
  endDate: '',
  order: 0,
};

function toDateInputValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

/**
 * Admin / Product Editor only (enforced again by the backend requireRole
 * guard on /admin/cms/advertisements and by the Next.js proxy allowlist).
 * Adds/changes the pamphlet image that pops up on the storefront.
 */
export function AdvertisementManager() {
  const { token, role } = useAuth();
  const canManage = role === 'ADMIN' || role === 'PRODUCT_EDITOR';

  const [advertisements, setAdvertisements] = useState<Advertisement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  // True when the deployed backend (api.nextechsystem.com) predates the
  // advertisement routes — i.e. the API returned its generic
  // "API route not found" 404 (see backend/src/app.ts catch-all).
  const [backendUnavailable, setBackendUnavailable] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showStatus = (type: 'success' | 'error', text: string) => setStatus({ type, text });

  const fetchAdvertisements = async () => {
    if (!token || !canManage) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await fetch('/api/admin/cms/advertisements', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) {
        const message = json?.error?.message || json?.message || 'Failed to load advertisements';
        if (res.status === 404 || message.includes('API route not found')) {
          setBackendUnavailable(true);
          throw new Error(
            'The backend API server (api.nextechsystem.com) is still running an older build that does not include the advertisement routes. Redeploy the backend from the latest GitHub commit (see backend-cpanel-update-20261225-advertisement.zip in the repo root), restart the Node app in cPanel, then refresh this page.',
          );
        }
        throw new Error(message);
      }
      setBackendUnavailable(false);
      setAdvertisements(Array.isArray(json.data) ? json.data : []);
    } catch (err: any) {
      showStatus('error', err.message || 'Error loading advertisements');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchAdvertisements();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, canManage]);

  if (!canManage) {
    return (
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
        Only an Administrator or Product Editor can manage advertisement pamphlets.
      </div>
    );
  }

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, order: advertisements.length });
    setStatus(null);
    setIsModalOpen(true);
  };

  const openEdit = (ad: Advertisement) => {
    setEditingId(ad.id);
    setForm({
      title: ad.title || '',
      subtitle: ad.subtitle || '',
      altText: ad.altText || '',
      linkUrl: ad.linkUrl || ad.link || '',
      buttonText: ad.buttonText || '',
      imageUrl: ad.imageUrl || ad.image || '',
      isActive: ad.isActive !== false,
      startDate: toDateInputValue(ad.startDate),
      endDate: toDateInputValue(ad.endDate),
      order: Number(ad.order) || 0,
    });
    setStatus(null);
    setIsModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showStatus('error', 'Pamphlet image must be under 5 MB.');
      return;
    }
    try {
      setUploading(true);
      const optimized = await convertImageFileToWebP(file);
      const formData = new FormData();
      formData.append('file', optimized);
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error?.message || 'Upload failed.');
      setForm((prev) => ({ ...prev, imageUrl: data.url }));
      showStatus('success', 'Pamphlet image uploaded. Click save to publish it.');
    } catch (err: any) {
      showStatus('error', err.message || 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.imageUrl.trim()) {
      showStatus('error', 'Please upload the pamphlet image first.');
      return;
    }
    try {
      setSaving(true);
      setStatus(null);
      const payload = {
        title: form.title.trim(),
        subtitle: form.subtitle.trim() || undefined,
        altText: form.altText.trim() || undefined,
        linkUrl: form.linkUrl.trim(),
        buttonText: form.buttonText.trim(),
        imageUrl: form.imageUrl.trim(),
        position: 'POPUP' as const,
        isActive: form.isActive,
        order: Number(form.order) || 0,
        startDate: form.startDate ? new Date(`${form.startDate}T00:00:00`).toISOString() : undefined,
        endDate: form.endDate ? new Date(`${form.endDate}T23:59:59`).toISOString() : undefined,
      };
      const res = await fetch(
        editingId ? `/api/admin/cms/advertisements/${editingId}` : '/api/admin/cms/advertisements',
        {
          method: editingId ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || json?.message || 'Failed to save advertisement');
      setIsModalOpen(false);
      showStatus('success', `Advertisement "${payload.title}" saved — it will pop up for customers when active.`);
      await fetchAdvertisements();
    } catch (err: any) {
      showStatus('error', err.message || 'Failed to save advertisement');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (ad: Advertisement) => {
    try {
      const res = await fetch(`/api/admin/cms/advertisements/${ad.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isActive: ad.isActive === false }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || 'Failed to update advertisement');
      await fetchAdvertisements();
    } catch (err: any) {
      showStatus('error', err.message || 'Failed to update advertisement');
    }
  };

  const handleDelete = async () => {
    if (!deletingId) return;
    try {
      setSaving(true);
      const res = await fetch(`/api/admin/cms/advertisements/${deletingId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || 'Failed to delete advertisement');
      setDeletingId(null);
      showStatus('success', 'Advertisement removed. It will no longer pop up.');
      await fetchAdvertisements();
    } catch (err: any) {
      showStatus('error', err.message || 'Failed to delete advertisement');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full text-xs font-medium px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500';

  return (
    <div className="space-y-6">
      {status && (
        <div
          className={`p-4 rounded-2xl border flex items-start gap-3 text-xs font-medium ${
            status.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-950/30 border-red-300 dark:border-red-800/80 text-red-800 dark:text-red-300'
          }`}
        >
          {status.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
          )}
          <div className="flex-1">{status.text}</div>
          <button onClick={() => setStatus(null)} className="text-slate-400 hover:text-slate-600 font-bold" aria-label="Dismiss">
            &times;
          </button>
        </div>
      )}

      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              <span>Advertisement Pamphlet Popup</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              The active pamphlet image pops up as soon as a customer opens the website.
              Only an Administrator or Product Editor can add or change it.
            </p>
          </div>
          <button
            onClick={openCreate}
            disabled={backendUnavailable}
            title={backendUnavailable ? 'Backend API must be redeployed before advertisements can be added' : undefined}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-purple-600/20 flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            <span>Add Advertisement Image</span>
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading advertisements…
          </div>
        ) : backendUnavailable ? (
          <div className="py-8 px-5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800/80 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
            <strong>Backend not deployed yet.</strong> The frontend (Vercel) is up to date, but the backend API
            server at <span className="font-mono">api.nextechsystem.com</span> is still running an older build
            without the advertisement routes, so pamphlets cannot be saved or shown yet. In cPanel, extract
            <span className="font-mono"> backend-cpanel-update-20261225-advertisement.zip</span> (repo root on GitHub)
            over the backend app folder, then restart the Node.js app — no <span className="font-mono">npm install</span> needed
            (no new dependencies). Refresh this page afterwards.
            <div className="mt-3">
              <button type="button" onClick={fetchAdvertisements} className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer">
                Retry
              </button>
            </div>
          </div>
        ) : advertisements.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No advertisement pamphlet yet. Click <strong>Add Advertisement Image</strong> to upload one.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {advertisements.map((ad) => {
              const isActive = ad.isActive !== false;
              return (
                <div
                  key={ad.id}
                  className={`p-4 rounded-2xl border bg-slate-50/80 dark:bg-slate-800/40 space-y-3 ${
                    isActive
                      ? 'border-slate-200 dark:border-slate-700/80'
                      : 'border-dashed border-slate-300 dark:border-slate-800 opacity-70'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div className="w-24 h-32 shrink-0 rounded-xl overflow-hidden bg-slate-950 flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={ad.imageUrl || ad.image} alt={ad.altText || ad.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-black text-slate-900 dark:text-white">{ad.title}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            isActive
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {isActive ? 'Active — pops up on open' : 'Inactive'}
                        </span>
                      </div>
                      {ad.subtitle && <p className="text-[11px] text-slate-500 line-clamp-2">{ad.subtitle}</p>}
                      <p className="text-[11px] font-mono text-slate-400 truncate">
                        {(ad.startDate || ad.endDate)
                          ? `${ad.startDate ? new Date(ad.startDate).toLocaleDateString() : '…'} → ${ad.endDate ? new Date(ad.endDate).toLocaleDateString() : '…'}`
                          : 'No schedule — always on while active'}
                        {ad.linkUrl ? ` · → ${ad.linkUrl}` : ''}
                      </p>
                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          onClick={() => openEdit(ad)}
                          className="p-2 rounded-lg bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-blue-600 border border-slate-200 dark:border-slate-700 cursor-pointer"
                          title="Edit advertisement"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => toggleActive(ad)}
                          className="p-2 rounded-lg bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600 border border-slate-200 dark:border-slate-700 cursor-pointer"
                          title={isActive ? 'Deactivate popup' : 'Activate popup'}
                        >
                          {isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={() => setDeletingId(ad.id)}
                          className="p-2 rounded-lg bg-white dark:bg-slate-800 text-slate-400 hover:text-red-600 border border-slate-200 dark:border-slate-700 cursor-pointer"
                          title="Delete advertisement"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* CREATE / EDIT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 max-w-xl w-full max-h-[90vh] overflow-y-auto space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2.5">
                <Megaphone className="w-4 h-4 text-purple-600" />
                {editingId ? 'Edit Advertisement' : 'Add Advertisement Pamphlet'}
              </h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300">Pamphlet Image *</label>
                <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={handleImageUpload} className="hidden" />
                <div className="flex items-start gap-4">
                  <div className="w-28 h-36 shrink-0 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700 overflow-hidden flex items-center justify-center">
                    {uploading ? (
                      <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
                    ) : form.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={form.imageUrl} alt={form.altText || form.title || 'Pamphlet preview'} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[10px] text-slate-400 text-center px-2">No image yet</span>
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                      className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {uploading ? 'Uploading…' : form.imageUrl ? 'Replace Image' : 'Upload Pamphlet Image'}
                    </button>
                    <input
                      type="text"
                      value={form.imageUrl}
                      onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                      placeholder="…or paste /api/upload/… image URL"
                      className={inputClass}
                    />
                    <p className="text-[11px] text-slate-400">PNG, JPG, WEBP or GIF, max 5 MB. It is shown whole (portrait pamphlets work best).</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Title *</label>
                  <input required type="text" maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} placeholder="e.g. Winter Sale — Up to 30% Off" />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Alt Text (accessibility)</label>
                  <input type="text" maxLength={200} value={form.altText} onChange={(e) => setForm({ ...form, altText: e.target.value })} className={inputClass} placeholder="Describe the pamphlet" />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">Subtitle (shown under the pamphlet)</label>
                <input type="text" value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} className={inputClass} placeholder="Optional short line" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Click Link (optional)</label>
                  <input type="text" value={form.linkUrl} onChange={(e) => setForm({ ...form, linkUrl: e.target.value })} className={inputClass} placeholder="/products or https://…" />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Button Text (optional)</label>
                  <input type="text" value={form.buttonText} onChange={(e) => setForm({ ...form, buttonText: e.target.value })} className={inputClass} placeholder="e.g. Shop Now" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Start Date</label>
                  <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className={inputClass} />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">End Date</label>
                  <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className={inputClass} />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Order</label>
                  <input type="number" value={form.order} onChange={(e) => setForm({ ...form, order: Number(e.target.value) })} className={inputClass} />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="h-4 w-4 rounded accent-blue-600" />
                Active — pop up as soon as a customer opens the website
              </label>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving || uploading} className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black shadow-md transition-all cursor-pointer disabled:opacity-50">
                  {saving ? 'Saving…' : editingId ? 'Save Advertisement' : 'Publish Advertisement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION */}
      {deletingId && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Delete this advertisement pamphlet? It will immediately stop popping up for customers.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setDeletingId(null)} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                Cancel
              </button>
              <button type="button" disabled={saving} onClick={handleDelete} className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-50">
                {saving ? 'Deleting…' : 'Delete Advertisement'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
