'use client';

import React, { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Cpu,
  Gpu,
  MemoryStick,
  Server,
  HardDrive,
  Router,
  ShieldCheck,
  Truck,
  Clock,
  Mail,
  MessageCircle,
  CheckCircle2,
  ArrowRight,
  Lock,
  Activity,
  Radar,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { StoreSettings } from '@/types';

interface MaintenanceExperienceProps {
  settings: StoreSettings;
  previewMode?: boolean;
}

const DEFAULT_STORE_NAME = 'NexTech Systems';
const DEFAULT_LOGO_URL = '/images/nextech-logo.webp';

/**
 * Legacy settings rows (bundled fallback data / older backend builds) still
 * carry storeName "ComNet International L.L.C.". Always brand the customer
 * facing maintenance page as NexTech Systems regardless of that stale value.
 */
function resolveStoreName(value?: string): string {
  const name = value?.trim();
  if (!name || /comnet/i.test(name)) return DEFAULT_STORE_NAME;
  return name;
}

function resolveLogoUrl(value?: string): string {
  const url = value?.trim();
  if (!url) return DEFAULT_LOGO_URL;
  if (/^(javascript|vbscript|data):/i.test(url)) return DEFAULT_LOGO_URL;
  if (/^\/api\/upload\/[a-f0-9]{24}$/i.test(url)) return url;
  if (/^https:\/\//i.test(url)) return url;
  if (/^\/(?!\/)[^\s"'<>\\]*$/.test(url)) return url;
  return DEFAULT_LOGO_URL;
}

const THEME_CLASSES: Record<
  'cyber-blue' | 'emerald-ops' | 'amber-upgrade',
  {
    orbA: string;
    orbB: string;
    pill: string;
    dot: string;
    headlineAccent: string;
    bar: string;
    button: string;
    iconColor: string;
    ringBorder: string;
  }
> = {
  'cyber-blue': {
    orbA: 'bg-blue-500/12',
    orbB: 'bg-cyan-400/12',
    pill: 'border-blue-200 bg-blue-50 text-blue-700',
    dot: 'bg-blue-600',
    headlineAccent: 'from-blue-600 via-cyan-500 to-blue-600',
    bar: 'from-blue-600 via-cyan-400 to-blue-500',
    button: 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/25',
    iconColor: 'text-blue-600',
    ringBorder: 'border-cyan-500/35',
  },
  'emerald-ops': {
    orbA: 'bg-emerald-500/12',
    orbB: 'bg-teal-400/12',
    pill: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-600',
    headlineAccent: 'from-emerald-600 via-teal-500 to-emerald-600',
    bar: 'from-emerald-600 via-teal-400 to-emerald-500',
    button: 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/25',
    iconColor: 'text-emerald-600',
    ringBorder: 'border-emerald-500/35',
  },
  'amber-upgrade': {
    orbA: 'bg-amber-500/12',
    orbB: 'bg-orange-400/12',
    pill: 'border-amber-200 bg-amber-50 text-amber-700',
    dot: 'bg-amber-500',
    headlineAccent: 'from-amber-600 via-orange-500 to-amber-600',
    bar: 'from-amber-500 via-orange-400 to-amber-500',
    button: 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/25',
    iconColor: 'text-amber-600',
    ringBorder: 'border-amber-500/35',
  },
};

const ORBIT_CHIPS = [
  { icon: Cpu, label: 'CPUs', className: 'left-[3%] top-[12%]', delay: '0s', deg: '-7deg' },
  { icon: Gpu, label: 'GPUs', className: 'right-[4%] top-[10%]', delay: '0.8s', deg: '6deg' },
  { icon: MemoryStick, label: 'DDR5 RAM', className: 'left-[6%] bottom-[18%]', delay: '1.5s', deg: '5deg' },
  { icon: Server, label: 'Servers', className: 'right-[6%] bottom-[20%]', delay: '0.4s', deg: '-5deg' },
  { icon: HardDrive, label: 'NVMe SSD', className: 'left-[13%] top-[42%] hidden xl:flex', delay: '2.1s', deg: '3deg' },
  { icon: Router, label: '10GbE', className: 'right-[12%] top-[44%] hidden xl:flex', delay: '1.2s', deg: '-3deg' },
];

export function MaintenanceExperience({ settings, previewMode = false }: MaintenanceExperienceProps) {
  const cfg = settings.maintenanceMode;
  const theme = THEME_CLASSES[cfg?.accentTheme || 'cyber-blue'];
  const progress = Math.max(5, Math.min(100, Number(cfg?.progressPercent ?? 78)));
  const rot = (deg: string): CSSProperties => ({ '--nf-rot': deg } as CSSProperties);

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [subscribedMsg, setSubscribedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!cfg?.showCountdown || !cfg?.estimatedReturnAt) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [cfg?.showCountdown, cfg?.estimatedReturnAt]);

  const countdown = useMemo(() => {
    if (!cfg?.estimatedReturnAt) return null;
    const target = new Date(cfg.estimatedReturnAt).getTime();
    if (Number.isNaN(target)) return null;
    const diff = Math.max(0, target - now);
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);
    const seconds = Math.floor((diff / 1000) % 60);
    return { days, hours, minutes, seconds, completed: diff === 0 };
  }, [cfg?.estimatedReturnAt, now]);

  const handleNotifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!email.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }
    try {
      setSubmitting(true);
      const res = await fetch('/api/content/maintenance-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || 'Unable to register right now.');
      }
      setSubscribedMsg(json.message || "You're on the VIP launch list!");
      setEmail('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not save your email.');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappNum = String(settings.whatsappNumber || settings.supportPhone || '').replace(/[^0-9]/g, '');
  const rawSupportEmail = String(settings.inquiryEmail || settings.supportEmail || 'support@nextechsystems.ae').trim();
  const supportEmail = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(rawSupportEmail)
    ? rawSupportEmail
    : 'support@nextechsystems.ae';
  const mailtoHref = `mailto:${supportEmail}?subject=${encodeURIComponent('Urgent Hardware Inquiry')}`;
  const whatsappHref = whatsappNum
    ? `https://wa.me/${whatsappNum}?text=${encodeURIComponent('Hello NexTech Systems Team, I need urgent hardware procurement assistance during maintenance.')}`
    : '';
  const storeName = resolveStoreName(settings.storeName);
  const logoUrl = resolveLogoUrl(settings.logoUrl);

  return (
    <div
      className={cn(
        'relative overflow-hidden bg-white text-slate-900 flex flex-col justify-between',
        previewMode ? 'rounded-2xl border border-slate-200 p-6 sm:p-8' : 'min-h-screen px-4 sm:px-6 lg:px-8 py-8 sm:py-10'
      )}
    >
      {/* Blueprint grid + drifting white-mode ambient glows (matching 404 aesthetic) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="nf-grid-bg absolute inset-0 opacity-80" />
        <div className={cn('nf-drift absolute -top-28 left-[8%] h-80 w-80 rounded-full blur-3xl', theme.orbA)} />
        <div
          className={cn('nf-drift absolute top-56 right-[5%] h-96 w-96 rounded-full blur-3xl', theme.orbB)}
          style={{ animationDelay: '-6s' }}
        />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-500/40 to-transparent" />
      </div>

      {/* Top Header */}
      <div className="relative z-10 max-w-5xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl overflow-hidden bg-white border border-slate-200/80 shadow-sm flex items-center justify-center p-0.5 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoUrl}
              alt={`${storeName} Logo`}
              width={36}
              height={36}
              className="w-full h-full object-contain"
              onError={(e) => {
                const target = e.currentTarget;
                if (target.src !== `${window.location.origin}${DEFAULT_LOGO_URL}`) {
                  target.src = DEFAULT_LOGO_URL;
                }
              }}
            />
          </div>
          <div>
            <div className="text-sm font-black tracking-tight text-slate-900">
              {storeName}
            </div>
            <div className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">
              {settings.siteTagline || 'Enterprise Technology Platform'}
            </div>
          </div>
        </div>

        <span
          className={cn(
            'inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] font-mono font-bold border shadow-2xs',
            theme.pill
          )}
        >
          <span className={cn('w-2 h-2 rounded-full animate-pulse', theme.dot)} />
          <span>MAINTENANCE · UPGRADING</span>
        </span>
      </div>

      {/* Main Hero Stage */}
      <div className="relative z-10 max-w-5xl w-full mx-auto my-8 sm:my-10 text-center">
        {/* Radar pulse rings */}
        {!previewMode && (
          <div aria-hidden="true" className="absolute left-1/2 top-8 -translate-x-1/2 pointer-events-none">
            <div className={cn('nf-radar absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full border-2', theme.ringBorder)} />
            <div
              className="nf-radar absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-blue-500/25"
              style={{ animationDelay: '1.2s' }}
            />
            <div className="nf-spin-slow absolute left-1/2 top-1/2 h-[22rem] w-[22rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-blue-500/15 sm:h-[27rem] sm:w-[27rem]" />
          </div>
        )}

        {/* Floating Hardware Chips */}
        {!previewMode &&
          ORBIT_CHIPS.map(({ icon: Icon, label, className, delay, deg }) => (
            <div
              key={label}
              aria-hidden="true"
              className={cn(
                'absolute z-10 hidden md:flex items-center gap-2 rounded-2xl border border-slate-200/90 bg-white/90 px-3 py-2 shadow-lg shadow-slate-900/5 backdrop-blur-md nf-float',
                className
              )}
              style={{ ...rot(deg), animationDelay: delay }}
            >
              <Icon className={cn('w-4 h-4', theme.iconColor)} />
              <span className="text-[11px] font-mono font-bold tracking-wide text-slate-600">{label}</span>
            </div>
          ))}

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="relative z-10 max-w-2xl mx-auto space-y-4"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-mono font-bold text-slate-600">
            <Wrench className={cn('w-3.5 h-3.5', theme.iconColor)} />
            <span>SCHEDULED INFRASTRUCTURE DEPLOYMENT</span>
          </div>

          <h1 className="font-heading text-3xl sm:text-5xl font-black tracking-tight leading-[1.08] text-slate-900">
            {cfg?.headline || (
              <>
                Upgrading Our{' '}
                <span className={cn('bg-gradient-to-r bg-clip-text text-transparent', theme.headlineAccent)}>
                  Compute Infrastructure
                </span>
                .
              </>
            )}
          </h1>

          <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto leading-relaxed">
            {cfg?.subtitle ||
              'We are deploying faster catalog search, real-time UAE warehouse stock telemetry, and new enterprise hardware drops. We will be back online shortly.'}
          </p>
        </motion.div>

        {/* Diagnostics Terminal + Live Progress Card (matching 404 page terminal card) */}
        <div className="relative z-10 mx-auto mt-8 max-w-xl text-left">
          <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-950 shadow-2xl shadow-blue-600/10">
            <div className="flex items-center gap-2 border-b border-slate-800 px-4 py-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
              <span className="ml-2 font-mono text-[11px] text-slate-400">nextech — live deployment</span>
              <span className="ml-auto font-mono text-[11px] font-bold text-cyan-400 flex items-center gap-1.5">
                <Radar className="w-3.5 h-3.5" />
                {progress}%
              </span>
            </div>
            <div className="relative px-4 py-4 font-mono text-[12px] sm:text-[13px] leading-relaxed space-y-2.5">
              <div className="nf-scanline pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-transparent via-cyan-400/10 to-transparent" />
              <p className="text-slate-300">
                <span className="text-cyan-400">$</span> deploy --cluster uae-storefront --zero-loss
              </p>
              <p className="text-emerald-400 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {cfg?.activeMilestone || 'Synchronizing live SKU inventory & pricing matrix...'}{' '}
                  <span className="nf-blink text-cyan-300">▌</span>
                </span>
              </p>
              <div className="h-2 w-full rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.7, ease: 'easeOut' }}
                  className={cn('h-full rounded-full bg-gradient-to-r', theme.bar)}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Live Countdown (White Mode Cards) */}
        {cfg?.showCountdown !== false && countdown && !countdown.completed && (
          <div className="relative z-10 flex items-center justify-center gap-3 sm:gap-4 mt-7">
            {[
              { label: 'Days', value: countdown.days },
              { label: 'Hours', value: countdown.hours },
              { label: 'Minutes', value: countdown.minutes },
              { label: 'Seconds', value: countdown.seconds },
            ].map(unit => (
              <div
                key={unit.label}
                className="w-16 sm:w-20 py-3 rounded-2xl bg-white border border-slate-200/90 shadow-lg shadow-slate-900/5"
              >
                <div className="text-xl sm:text-2xl font-black font-mono text-slate-900">
                  {String(unit.value).padStart(2, '0')}
                </div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mt-0.5">
                  {unit.label}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* VIP Launch Notification Bar (matching 404 search bar style) */}
        {cfg?.showNotifyForm !== false && (
          <div className="relative z-10 max-w-xl mx-auto mt-7">
            {subscribedMsg ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center justify-center gap-2 shadow-sm"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{subscribedMsg}</span>
              </motion.div>
            ) : (
              <form
                onSubmit={handleNotifySubmit}
                className="group flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg shadow-slate-900/5 transition-all focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/15"
              >
                <Mail className="ml-2.5 w-4 h-4 shrink-0 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="Enter your email for instant relaunch notification..."
                  className="min-w-0 flex-1 bg-transparent px-1 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-md transition-all active:scale-[0.97] disabled:opacity-50 cursor-pointer',
                    theme.button
                  )}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Saving...' : 'Notify Me'}</span>
                </button>
              </form>
            )}
            {errorMsg && <p className="text-[11px] text-rose-600 mt-1.5 font-medium">{errorMsg}</p>}
          </div>
        )}

        {/* Urgent Concierge Lifeline */}
        {cfg?.showWhatsAppConcierge !== false && (
          <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 mt-6">
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-emerald-500/20 transition-all"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp Procurement Desk</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            )}
            <a
              href={mailtoHref}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-2 shadow-xs transition-all"
            >
              <Mail className="w-4 h-4 text-slate-500" />
              <span>Email Sales Support</span>
            </a>
          </div>
        )}

        {/* Brand Trust Cards (White Mode) */}
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-8 text-left max-w-3xl mx-auto">
          {[
            { icon: ShieldCheck, title: 'Official Warranty', desc: 'Factory-sealed GCC enterprise hardware' },
            { icon: Truck, title: 'Express UAE Dispatch', desc: 'Insured same-day courier across Emirates' },
            { icon: Clock, title: '0% Split-in-4 BNPL', desc: 'Tabby & Tamara instant approval at checkout' },
          ].map(card => (
            <div
              key={card.title}
              className="p-4 rounded-2xl bg-white/90 border border-slate-200/90 shadow-md shadow-slate-900/5 flex items-start gap-3"
            >
              <div className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0">
                <card.icon className={cn('w-4 h-4', theme.iconColor)} />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">{card.title}</div>
                <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">{card.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      {!previewMode && (
        <div className="relative z-10 max-w-5xl w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500 border-t border-slate-200/80 pt-4">
          <span>&copy; {new Date().getFullYear()} {storeName}. All rights reserved.</span>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-900 font-medium transition-colors"
          >
            <Lock className="w-3 h-3" />
            <span>Administrator Sign-In</span>
          </Link>
        </div>
      )}
    </div>
  );
}
