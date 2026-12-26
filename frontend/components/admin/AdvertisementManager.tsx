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
  RefreshCw,
} from 'lucide-react';

function safeImageSrc(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (/^(javascript|vbscript|data):/i.test(trimmed)) return '';
  if (/^\/api\/upload\/[a-f0-9]{24}$/i.test(trimmed)) return trimmed;
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  if (/^\/(?!\/)[^\s"'<>\\]*$/.test(trimmed)) return trimmed;
  return '';
}

/**
 * Admin / Product Editor only (enforced again by the backend requireRole
 * guard on /admin/cms/advertisements and by the Next.js proxy allowlist).
 * Adds/replaces only the pamphlet image that pops up on the storefront.
 */
export function AdvertisementManager() {
  const { token, role } = useAuth();
  const canManage = role === 'ADMIN' || role === 'PRODUCT_EDITOR';

  const [advertisements, setAdvertisements] = useState<Advertisement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showStatus = (type: 'success' | 'error', text: string) => setStatus({ type, text });

  const fetchAdvertisements = async () => {
    if (!token || !canManage) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setLoadError(null);
      const res = await fetch('/api/admin/cms/advertisements', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 404) {
        setLoadError(
          'The advertisement API is not available on the deployed backend yet. Deploy the latest backend build, then click Retry.',
        );
        return;
      }
      if (!res.ok) {
        throw new Error(json?.error?.message || json?.message || 'Failed to load advertisements');
      }
      setAdvertisements(Array.isArray(json.data) ? json.data : []);
    } catch (err: any) {
      setLoadError(err.message || 'Error loading advertisements');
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
        Only an Administrator or Product Editor can add the advertisement pamphlet image.
      </div>
    );
  }

  const openCreate = () => {
    setEditingId(null);
    setImageUrl('');
    setStatus(null);
    setIsModalOpen(true);
  };

  const openEdit = (ad: Advertisement) => {
    setEditingId(ad.id);
    setImageUrl(ad.imageUrl || ad.image || '');
    setStatus(null);
    setIsModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showStatus('error', 'Please select a PNG, JPG, WEBP or GIF image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showStatus('error', 'Pamphlet image must be under 5 MB.');
      return;
    }
    try {
      setUploading(true);
      setStatus(null);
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
      const uploadedUrl = safeImageSrc(data.url);
      if (!uploadedUrl) throw new Error('Upload returned an unsafe image URL.');
      setImageUrl(uploadedUrl);
      showStatus('success', 'Pamphlet image uploaded. Click save to publish it.');
    } catch (err: any) {
      showStatus('error', err.message || 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const safeUrl = safeImageSrc(imageUrl);
    if (!safeUrl) {
      showStatus('error', 'Please upload the advertisement pamphlet image first.');
      return;
    }
    try {
      setSaving(true);
      setStatus(null);
      const res = await fetch(
        editingId ? `/api/admin/cms/advertisements/${editingId}` : '/api/admin/cms/advertisements',
        {
          method: editingId ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ imageUrl: safeUrl }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message || json?.message || 'Failed to save advertisement image');
      setIsModalOpen(false);
      setImageUrl('');
      setEditingId(null);
      showStatus(
        'success',
        editingId
          ? 'Advertisement pamphlet image updated — customers will see the new image on their next visit.'
          : 'Advertisement pamphlet image added — it now pops up when customers open the website.',
      );
      await fetchAdvertisements();
    } catch (err: any) {
      showStatus('error', err.message || 'Failed to save advertisement image');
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
      const json = await res.json().catch(() => ({}));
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
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message || 'Failed to delete advertisement');
      setDeletingId(null);
      showStatus('success', 'Advertisement pamphlet removed. It will no longer pop up.');
      await fetchAdvertisements();
    } catch (err: any) {
      showStatus('error', err.message || 'Failed to delete advertisement');
    } finally {
      setSaving(false);
    }
  };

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
              Upload the pamphlet image only. It pops up over a blurred storefront background as soon as a customer
              opens the website, covering about 55% of the page, with a cancel/cross button to close it.
              Only an Administrator or Product Editor can add this image.
            </p>
          </div>
          <button
            onClick={openCreate}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-purple-600/20 flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Advertisement Image</span>
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading advertisements…
          </div>
        ) : loadError ? (
          <div className="py-8 px-4 text-center space-y-3">
            <p className="text-xs text-red-600 dark:text-red-400 max-w-md mx-auto">{loadError}</p>
            <button
              type="button"
              onClick={fetchAdvertisements}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        ) : advertisements.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No advertisement pamphlet yet. Click <strong>Add Advertisement Image</strong> to upload one.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {advertisements.map((ad) => {
              const isActive = ad.isActive !== false;
              const src = safeImageSrc(ad.imageUrl || ad.image);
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
                      {src ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={src} alt={ad.altText || ad.title || 'Advertisement pamphlet'} className="w-full h-full object-contain" />
                      ) : (
                        <span className="text-[10px] text-slate-400">No preview</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-black text-slate-900 dark:text-white">
                          {ad.title || 'Advertisement Pamphlet'}
                        </span>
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
                      <p className="text-[11px] font-mono text-slate-400 truncate">
                        {ad.updatedAt ? `Updated ${new Date(ad.updatedAt).toLocaleString()}` : 'Pamphlet image'}
                      </p>
                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          onClick={() => openEdit(ad)}
                          className="p-2 rounded-lg bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-blue-600 border border-slate-200 dark:border-slate-700 cursor-pointer"
                          title="Replace advertisement image"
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

      {/* ADD / REPLACE IMAGE MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 max-w-lg w-full max-h-[90vh] overflow-y-auto space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2.5">
                <Megaphone className="w-4 h-4 text-purple-600" />
                {editingId ? 'Replace Advertisement Image' : 'Add Advertisement Pamphlet'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="space-y-2">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">Pamphlet Image *</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <div className="flex flex-col items-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-300 dark:border-slate-700">
                  <div className="w-48 h-64 rounded-2xl bg-slate-950 border border-slate-200 dark:border-slate-700 overflow-hidden flex items-center justify-center">
                    {uploading ? (
                      <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
                    ) : imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={safeImageSrc(imageUrl)} alt="Pamphlet preview" className="w-full h-full object-contain" />
                    ) : (
                      <span className="text-[11px] text-slate-400 text-center px-3">No pamphlet image yet</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {uploading ? 'Uploading…' : imageUrl ? 'Replace Image' : 'Upload Pamphlet Image'}
                  </button>
                  <p className="text-[11px] text-slate-400 text-center">
                    PNG, JPG, WEBP or GIF, max 5 MB. Only the image is required.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading || !imageUrl}
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black shadow-md transition-all cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Saving…' : editingId ? 'Save Image' : 'Publish Advertisement'}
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
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Deleting…' : 'Delete Advertisement'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
