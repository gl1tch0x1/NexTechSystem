'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Globe,
  Wrench,
  Save,
  RefreshCw,
  Eye,
  Sparkles,
  Store,
  CreditCard,
  MessageCircle,
  Share2,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { ApiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { MotionToastViewport, ToastItem, NotificationVariant } from '@/components/ui/MotionNotification';
import { MaintenanceExperience } from '@/components/layout/MaintenanceExperience';
import type { StoreSettings, PaymentMethodSettings } from '@/types';
import { DEFAULT_PAYMENT_METHOD_SETTINGS } from '@/types';

const MAINTENANCE_PRESETS = [
  {
    label: 'Infrastructure Upgrade',
    headline: 'Upgrading Our Compute Infrastructure.',
    subtitle:
      'We are deploying faster catalog search, real-time UAE warehouse stock telemetry, and new enterprise hardware drops.',
    milestone: 'Synchronizing live SKU inventory & pricing matrix...',
    progress: 78,
  },
  {
    label: 'New GPU Drop',
    headline: 'Incoming Next-Gen Hardware Drop.',
    subtitle:
      'Our engineering team is loading fresh RTX & Xeon allocations with instant Tabby & Tamara checkout. Back in minutes.',
    milestone: 'Calibrating factory-sealed batch allocations...',
    progress: 88,
  },
  {
    label: 'Flash Price Refresh',
    headline: 'Refreshing Enterprise Pricing & Deals.',
    subtitle:
      'Updating GCC wholesale tiers, B2B quote margins, and promotional voucher bundles for our valued clients.',
    milestone: 'Applying updated VAT & multi-currency rates...',
    progress: 65,
  },
];

export default function AdminWebsiteSettingsPage() {
  const { token } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // General Brand & SEO
  const [storeName, setStoreName] = useState('NexTech Systems');
  const [logoUrl, setLogoUrl] = useState('/images/nextech-logo.webp');
  const [siteTagline, setSiteTagline] = useState('Enterprise Technology Platform');
  const [seoTitle, setSeoTitle] = useState('NexTech Systems | Enterprise Computing & Hardware Solutions');
  const [seoDescription, setSeoDescription] = useState(
    'Enterprise computing and hardware solutions, AI workstations, gaming PCs, rack servers and networking equipment across the GCC.'
  );
  const [address, setAddress] = useState('Silicon Oasis Tech Park, Dubai, UAE');
  const [taxRegistrationNumber, setTaxRegistrationNumber] = useState('TRN-10029384910003');

  // Maintenance Mode
  const [maintEnabled, setMaintEnabled] = useState(false);
  const [maintHeadline, setMaintHeadline] = useState('Upgrading Our Compute Infrastructure.');
  const [maintSubtitle, setMaintSubtitle] = useState(
    'We are deploying faster catalog search, real-time UAE warehouse stock telemetry, and new enterprise hardware drops.'
  );
  const [maintReturnAt, setMaintReturnAt] = useState('');
  const [maintProgress, setMaintProgress] = useState(78);
  const [maintMilestone, setMaintMilestone] = useState('Synchronizing live SKU inventory & pricing matrix...');
  const [maintShowCountdown, setMaintShowCountdown] = useState(true);
  const [maintShowNotify, setMaintShowNotify] = useState(true);
  const [maintShowWhatsApp, setMaintShowWhatsApp] = useState(true);
  const [maintAllowAdminBypass, setMaintAllowAdminBypass] = useState(true);
  const [maintTheme, setMaintTheme] = useState<'cyber-blue' | 'emerald-ops' | 'amber-upgrade'>('cyber-blue');

  // Commerce & Checkout
  const [defaultCurrency, setDefaultCurrency] = useState('AED');
  const [currencySymbol, setCurrencySymbol] = useState('AED ');
  const [taxRate, setTaxRate] = useState(5);
  const [standardShippingFee, setStandardShippingFee] = useState(25);
  const [freeShippingThreshold, setFreeShippingThreshold] = useState(500);
  const [minOrderAmount, setMinOrderAmount] = useState(0);
  const [enableGuestCheckout, setEnableGuestCheckout] = useState(true);
  const [enableB2BQuotes, setEnableB2BQuotes] = useState(true);
  const [enableWishlist, setEnableWishlist] = useState(true);
  const [enableReviews, setEnableReviews] = useState(true);
  const [isLandingDiscountBannerActive, setIsLandingDiscountBannerActive] = useState(true);
  const [featuredLandingCouponCode, setFeaturedLandingCouponCode] = useState('TECH10');

  // Payment Method Availability
  const [paymentMethodSettings, setPaymentMethodSettings] = useState<PaymentMethodSettings>(DEFAULT_PAYMENT_METHOD_SETTINGS);

  // Contact & Social
  const [supportEmail, setSupportEmail] = useState('support@nextechsystems.ae');
  const [inquiryEmail, setInquiryEmail] = useState('sales@nextechsystems.ae');
  const [supportPhone, setSupportPhone] = useState('+971 4 800 TECH');
  const [whatsappNumber, setWhatsappNumber] = useState('971500000000');
  const [facebook, setFacebook] = useState('');
  const [twitter, setTwitter] = useState('');
  const [instagram, setInstagram] = useState('');
  const [linkedin, setLinkedin] = useState('');

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const pushToast = useCallback((title: string, description?: string, variant: NotificationVariant = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts(prev => [...prev.slice(-2), { id, title, description, variant }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  }, []);

  const applySettings = (s: StoreSettings) => {
    if (!s) return;
    // Older backend/bundled settings still carry the legacy ComNet name.
    // Never surface or re-save it - the storefront brand is NexTech Systems.
    if (s.storeName) {
      setStoreName(/comnet/i.test(s.storeName) ? 'NexTech Systems' : s.storeName);
    }
    if (s.logoUrl && s.logoUrl.trim()) setLogoUrl(s.logoUrl.trim());
    if (s.siteTagline !== undefined) setSiteTagline(s.siteTagline);
    if (s.seoTitle !== undefined) setSeoTitle(s.seoTitle);
    if (s.seoDescription !== undefined) setSeoDescription(s.seoDescription);
    if (s.address) setAddress(s.address);
    if (s.taxRegistrationNumber) setTaxRegistrationNumber(s.taxRegistrationNumber);

    if (s.maintenanceMode) {
      setMaintEnabled(Boolean(s.maintenanceMode.enabled));
      if (s.maintenanceMode.headline) setMaintHeadline(s.maintenanceMode.headline);
      if (s.maintenanceMode.subtitle) setMaintSubtitle(s.maintenanceMode.subtitle);
      if (s.maintenanceMode.estimatedReturnAt) {
        const dt = new Date(s.maintenanceMode.estimatedReturnAt);
        if (!Number.isNaN(dt.getTime())) {
          setMaintReturnAt(dt.toISOString().slice(0, 16));
        }
      }
      if (s.maintenanceMode.progressPercent !== undefined) setMaintProgress(s.maintenanceMode.progressPercent);
      if (s.maintenanceMode.activeMilestone) setMaintMilestone(s.maintenanceMode.activeMilestone);
      setMaintShowCountdown(s.maintenanceMode.showCountdown !== false);
      setMaintShowNotify(s.maintenanceMode.showNotifyForm !== false);
      setMaintShowWhatsApp(s.maintenanceMode.showWhatsAppConcierge !== false);
      setMaintAllowAdminBypass(s.maintenanceMode.allowAdminBypass !== false);
      if (s.maintenanceMode.accentTheme) setMaintTheme(s.maintenanceMode.accentTheme);
    }

    if (s.defaultCurrency) setDefaultCurrency(s.defaultCurrency);
    if (s.currencySymbol) setCurrencySymbol(s.currencySymbol);
    if (s.taxRate !== undefined) setTaxRate(Number(s.taxRate));
    if (s.standardShippingFee !== undefined) setStandardShippingFee(Number(s.standardShippingFee));
    if (s.freeShippingThreshold !== undefined) setFreeShippingThreshold(Number(s.freeShippingThreshold));
    if (s.isLandingDiscountBannerActive !== undefined) setIsLandingDiscountBannerActive(s.isLandingDiscountBannerActive);
    if (s.featuredLandingCouponCode) setFeaturedLandingCouponCode(s.featuredLandingCouponCode);

    if (s.checkoutSettings) {
      setEnableGuestCheckout(s.checkoutSettings.enableGuestCheckout !== false);
      setEnableB2BQuotes(s.checkoutSettings.enableB2BQuotes !== false);
      setEnableWishlist(s.checkoutSettings.enableWishlist !== false);
      setEnableReviews(s.checkoutSettings.enableReviews !== false);
      if (s.checkoutSettings.minOrderAmount !== undefined) setMinOrderAmount(Number(s.checkoutSettings.minOrderAmount));
    }

    if (s.paymentMethodSettings) {
      setPaymentMethodSettings({
        CREDIT_CARD: Boolean(s.paymentMethodSettings.CREDIT_CARD),
        TABBY: Boolean(s.paymentMethodSettings.TABBY),
        TAMARA: Boolean(s.paymentMethodSettings.TAMARA),
        BANK_TRANSFER: Boolean(s.paymentMethodSettings.BANK_TRANSFER),
        COD: Boolean(s.paymentMethodSettings.COD),
        IN_STORE: Boolean(s.paymentMethodSettings.IN_STORE),
      });
    }

    if (s.supportEmail) setSupportEmail(s.supportEmail);
    if (s.inquiryEmail !== undefined) setInquiryEmail(s.inquiryEmail);
    if (s.supportPhone) setSupportPhone(s.supportPhone);
    if (s.whatsappNumber !== undefined) setWhatsappNumber(s.whatsappNumber);
    if (s.socialLinks) {
      setFacebook(s.socialLinks.facebook || '');
      setTwitter(s.socialLinks.twitter || '');
      setInstagram(s.socialLinks.instagram || '');
      setLinkedin(s.socialLinks.linkedin || '');
    }
  };

  const fetchSettings = useCallback(async () => {
    try {
      setLoading(true);
      const res = await ApiClient.get<StoreSettings>('/admin/settings', { token: token || undefined });
      applySettings(res);
    } catch (err: any) {
      pushToast('Load Failed', err?.message || 'Could not load website settings.', 'error');
    } finally {
      setLoading(false);
    }
  }, [token, pushToast]);

  useEffect(() => {
    if (token) fetchSettings();
  }, [token, fetchSettings]);

  const buildSettingsPayload = (): Partial<StoreSettings> => ({
    storeName: !storeName.trim() || /comnet/i.test(storeName) ? 'NexTech Systems' : storeName.trim(),
    logoUrl: logoUrl.trim() || '/images/nextech-logo.webp',
    siteTagline: siteTagline.trim(),
    seoTitle: seoTitle.trim(),
    seoDescription: seoDescription.trim(),
    address: address.trim(),
    taxRegistrationNumber: taxRegistrationNumber.trim(),
    maintenanceMode: {
      enabled: maintEnabled,
      headline: maintHeadline.trim(),
      subtitle: maintSubtitle.trim(),
      estimatedReturnAt: maintReturnAt ? new Date(maintReturnAt).toISOString() : undefined,
      progressPercent: Number(maintProgress),
      activeMilestone: maintMilestone.trim(),
      showCountdown: maintShowCountdown,
      showNotifyForm: maintShowNotify,
      showWhatsAppConcierge: maintShowWhatsApp,
      allowAdminBypass: maintAllowAdminBypass,
      accentTheme: maintTheme,
    },
    defaultCurrency: defaultCurrency.trim() || 'AED',
    currencySymbol: currencySymbol || 'AED ',
    taxRate: Number(taxRate) || 0,
    standardShippingFee: Number(standardShippingFee) || 0,
    freeShippingThreshold: Number(freeShippingThreshold) || 0,
    isLandingDiscountBannerActive,
    featuredLandingCouponCode: featuredLandingCouponCode.trim(),
    checkoutSettings: {
      enableGuestCheckout,
      enableB2BQuotes,
      enableWishlist,
      enableReviews,
      minOrderAmount: Number(minOrderAmount) || 0,
    },
    paymentMethodSettings: {
      CREDIT_CARD: Boolean(paymentMethodSettings.CREDIT_CARD),
      TABBY: Boolean(paymentMethodSettings.TABBY),
      TAMARA: Boolean(paymentMethodSettings.TAMARA),
      BANK_TRANSFER: Boolean(paymentMethodSettings.BANK_TRANSFER),
      COD: Boolean(paymentMethodSettings.COD),
      IN_STORE: Boolean(paymentMethodSettings.IN_STORE),
    },
    supportEmail: supportEmail.trim(),
    inquiryEmail: inquiryEmail.trim(),
    supportPhone: supportPhone.trim(),
    whatsappNumber: whatsappNumber.trim(),
    socialLinks: {
      facebook: facebook.trim(),
      twitter: twitter.trim(),
      instagram: instagram.trim(),
      linkedin: linkedin.trim(),
    },
  });

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      setSaving(true);
      const payload = buildSettingsPayload();
      const updated = await ApiClient.put<StoreSettings>('/admin/settings', payload, {
        token: token || undefined,
      });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('store-settings-updated', { detail: updated }));
      }
      pushToast(
        'Website Settings Saved',
        maintEnabled
          ? 'Settings updated — Creative Maintenance Mode is now ACTIVE for customers.'
          : 'All storefront settings updated successfully.',
        'success'
      );
    } catch (err: any) {
      pushToast('Save Failed', err?.message || 'Could not update website settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const previewSettings = buildSettingsPayload() as StoreSettings;

  return (
    <form onSubmit={handleSave} className="max-w-6xl mx-auto space-y-6 pb-14">
      {/* Top Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-blue-600/10 text-blue-600 dark:text-cyan-400 border border-blue-500/20 flex items-center justify-center shrink-0">
            <Globe className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
              Website Settings & Maintenance Studio
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Control storefront identity, SEO metadata, checkout & shipping defaults, and launch an interactive Maintenance Mode Lounge that keeps customer attention.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={fetchSettings}
            disabled={loading}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
            <span>Reload</span>
          </button>
          <button
            type="submit"
            disabled={saving || loading}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Website Settings'}</span>
          </button>
        </div>
      </div>

      {/* 1. CREATIVE MAINTENANCE MODE STUDIO */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn(
          'rounded-3xl border p-6 shadow-xs space-y-5 transition-colors',
          maintEnabled
            ? 'bg-amber-50/40 dark:bg-amber-950/15 border-amber-300 dark:border-amber-700/60'
            : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800'
        )}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                'w-10 h-10 rounded-2xl flex items-center justify-center border',
                maintEnabled
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              )}
            >
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-black text-slate-900 dark:text-white">
                  Interactive Maintenance Mode
                </h2>
                <span
                  className={cn(
                    'px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border',
                    maintEnabled
                      ? 'bg-amber-500 text-slate-950 border-amber-600'
                      : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                  )}
                >
                  {maintEnabled ? 'MAINTENANCE ACTIVE' : 'STOREFRONT LIVE'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Replaces the public storefront with an engaging upgrade lounge featuring live progress, countdown timer, VIP email alerts, and WhatsApp concierge.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowPreview(v => !v)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500 flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400" />
              <span>{showPreview ? 'Hide Preview' : 'Live Preview'}</span>
            </button>

            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={maintEnabled}
                onChange={e => setMaintEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 peer-checked:bg-amber-500 rounded-full relative transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:bg-white after:rounded-full after:transition-transform peer-checked:after:translate-x-5" />
            </label>
          </div>
        </div>

        {/* Quick Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-blue-500" /> Presets:
          </span>
          {MAINTENANCE_PRESETS.map(p => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setMaintHeadline(p.headline);
                setMaintSubtitle(p.subtitle);
                setMaintMilestone(p.milestone);
                setMaintProgress(p.progress);
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-[11px] font-semibold text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 transition-colors cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Headline</label>
            <input
              type="text"
              value={maintHeadline}
              onChange={e => setMaintHeadline(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Active Milestone Label</label>
            <input
              type="text"
              value={maintMilestone}
              onChange={e => setMaintMilestone(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200"
            />
          </div>
          <div className="md:col-span-2 space-y-1">
            <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Customer Message</label>
            <textarea
              rows={2}
              value={maintSubtitle}
              onChange={e => setMaintSubtitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
              Estimated Return Date & Time (for Live Countdown)
            </label>
            <input
              type="datetime-local"
              value={maintReturnAt}
              onChange={e => setMaintReturnAt(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                Upgrade Progress ({maintProgress}%)
              </label>
              <input
                type="range"
                min={5}
                max={100}
                value={maintProgress}
                onChange={e => setMaintProgress(Number(e.target.value))}
                className="w-full accent-blue-600 mt-2"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Accent Theme</label>
              <select
                value={maintTheme}
                onChange={e => setMaintTheme(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                <option value="cyber-blue">Cyber Blue</option>
                <option value="emerald-ops">Emerald Ops</option>
                <option value="amber-upgrade">Amber Upgrade</option>
              </select>
            </div>
          </div>
        </div>

        {/* Engagement Toggles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          {[
            { label: 'Live Countdown', checked: maintShowCountdown, set: setMaintShowCountdown },
            { label: 'VIP Email Notify', checked: maintShowNotify, set: setMaintShowNotify },
            { label: 'WhatsApp Concierge', checked: maintShowWhatsApp, set: setMaintShowWhatsApp },
            { label: 'Admin Bypass', checked: maintAllowAdminBypass, set: setMaintAllowAdminBypass },
          ].map(toggle => (
            <label
              key={toggle.label}
              className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              <span>{toggle.label}</span>
              <input
                type="checkbox"
                checked={toggle.checked}
                onChange={e => toggle.set(e.target.checked)}
                className="rounded accent-blue-600"
              />
            </label>
          ))}
        </div>

        {showPreview && (
          <div className="pt-2">
            <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 mb-2">
              Customer View Preview
            </div>
            <MaintenanceExperience settings={previewSettings} previewMode />
          </div>
        )}
      </motion.section>

      {/* 2. BRAND IDENTITY & SEO + COMMERCE DEFAULTS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Brand Identity & SEO */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
            <Store className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
            <h2 className="text-sm font-black text-slate-900 dark:text-white">Brand Identity & SEO</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Store Name</label>
              <input
                type="text"
                value={storeName}
                onChange={e => setStoreName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Site Tagline</label>
              <input
                type="text"
                value={siteTagline}
                onChange={e => setSiteTagline(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Default SEO Meta Title</label>
            <input
              type="text"
              value={seoTitle}
              onChange={e => setSeoTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Default SEO Meta Description</label>
            <textarea
              rows={2}
              value={seoDescription}
              onChange={e => setSeoDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">HQ Address</label>
              <input
                type="text"
                value={address}
                onChange={e => setAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">UAE TRN</label>
              <input
                type="text"
                value={taxRegistrationNumber}
                onChange={e => setTaxRegistrationNumber(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
              />
            </div>
          </div>
        </section>

        {/* Commerce, Shipping & Feature Controls */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
            <CreditCard className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm font-black text-slate-900 dark:text-white">Commerce, VAT & Shipping</h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Currency</label>
              <input
                type="text"
                value={defaultCurrency}
                onChange={e => setDefaultCurrency(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">VAT Rate (%)</label>
              <input
                type="number"
                min={0}
                max={30}
                step={0.5}
                value={taxRate}
                onChange={e => setTaxRate(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Shipping Fee (AED)</label>
              <input
                type="number"
                min={0}
                value={standardShippingFee}
                onChange={e => setStandardShippingFee(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Free Shipping Over</label>
              <input
                type="number"
                min={0}
                value={freeShippingThreshold}
                onChange={e => setFreeShippingThreshold(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Min Order (AED)</label>
              <input
                type="number"
                min={0}
                value={minOrderAmount}
                onChange={e => setMinOrderAmount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                <Tag className="w-3 h-3" /> Promo Coupon
              </label>
              <input
                type="text"
                value={featuredLandingCouponCode}
                onChange={e => setFeaturedLandingCouponCode(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            {[
              { label: 'Guest Checkout', checked: enableGuestCheckout, set: setEnableGuestCheckout },
              { label: 'B2B Quotes Engine', checked: enableB2BQuotes, set: setEnableB2BQuotes },
              { label: 'Customer Wishlist', checked: enableWishlist, set: setEnableWishlist },
              { label: 'Product Reviews', checked: enableReviews, set: setEnableReviews },
              { label: 'Homepage Voucher Banner', checked: isLandingDiscountBannerActive, set: setIsLandingDiscountBannerActive },
            ].map(item => (
              <label
                key={item.label}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={e => item.set(e.target.checked)}
                  className="rounded accent-blue-600"
                />
              </label>
            ))}
          </div>
        </section>

        {/* Payment Method Availability */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
            <CreditCard className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-sm font-black text-slate-900 dark:text-white">Payment Method Availability</h2>
          </div>

          <div className="text-[11px] text-slate-600 dark:text-slate-400">
            Control which payment methods are available to customers at checkout. Admin orders can use any method regardless of these settings.
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            {[
              { key: 'CREDIT_CARD' as const, label: 'Credit/Debit Card', checked: paymentMethodSettings.CREDIT_CARD, set: (v: boolean) => setPaymentMethodSettings(prev => ({ ...prev, CREDIT_CARD: v })) },
              { key: 'TABBY' as const, label: 'Tabby (BNPL)', checked: paymentMethodSettings.TABBY, set: (v: boolean) => setPaymentMethodSettings(prev => ({ ...prev, TABBY: v })) },
              { key: 'TAMARA' as const, label: 'Tamara (BNPL)', checked: paymentMethodSettings.TAMARA, set: (v: boolean) => setPaymentMethodSettings(prev => ({ ...prev, TAMARA: v })) },
              { key: 'BANK_TRANSFER' as const, label: 'Bank/Wire Transfer', checked: paymentMethodSettings.BANK_TRANSFER, set: (v: boolean) => setPaymentMethodSettings(prev => ({ ...prev, BANK_TRANSFER: v })) },
              { key: 'COD' as const, label: 'Cash on Delivery', checked: paymentMethodSettings.COD, set: (v: boolean) => setPaymentMethodSettings(prev => ({ ...prev, COD: v })) },
              { key: 'IN_STORE' as const, label: 'In-Store Pickup', checked: paymentMethodSettings.IN_STORE, set: (v: boolean) => setPaymentMethodSettings(prev => ({ ...prev, IN_STORE: v })) },
            ].map(item => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={e => item.set(e.target.checked)}
                  className="rounded accent-blue-600"
                />
              </label>
            ))}
          </div>
        </section>

        {/* Support & Concierge */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
            <MessageCircle className="w-4 h-4 text-[#25D366]" />
            <h2 className="text-sm font-black text-slate-900 dark:text-white">Support & WhatsApp Concierge</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Support Email</label>
              <input
                type="email"
                value={supportEmail}
                onChange={e => setSupportEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Sales Inquiry Email</label>
              <input
                type="email"
                value={inquiryEmail}
                onChange={e => setInquiryEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Support Phone</label>
              <input
                type="text"
                value={supportPhone}
                onChange={e => setSupportPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">WhatsApp Number (Digits)</label>
              <input
                type="text"
                value={whatsappNumber}
                onChange={e => setWhatsappNumber(e.target.value)}
                placeholder="971500000000"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
              />
            </div>
          </div>
        </section>

        {/* Social Media Links */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
            <Share2 className="w-4 h-4 text-violet-600 dark:text-violet-400" />
            <h2 className="text-sm font-black text-slate-900 dark:text-white">Social & Enterprise Channels</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">LinkedIn URL</label>
              <input
                type="url"
                value={linkedin}
                onChange={e => setLinkedin(e.target.value)}
                placeholder="https://linkedin.com/company/..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">X / Twitter URL</label>
              <input
                type="url"
                value={twitter}
                onChange={e => setTwitter(e.target.value)}
                placeholder="https://x.com/..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Instagram URL</label>
              <input
                type="url"
                value={instagram}
                onChange={e => setInstagram(e.target.value)}
                placeholder="https://instagram.com/..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Facebook URL</label>
              <input
                type="url"
                value={facebook}
                onChange={e => setFacebook(e.target.value)}
                placeholder="https://facebook.com/..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>Changes sync immediately across the storefront, checkout, and maintenance experience.</span>
          </div>
        </section>
      </div>

      <MotionToastViewport toasts={toasts} onDismiss={dismissToast} />
    </form>
  );
}
