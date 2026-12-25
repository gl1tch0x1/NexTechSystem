'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Cpu,
  ShieldCheck,
  Truck,
  Sparkles,
  Clock,
  Mail,
  MessageCircle,
  CheckCircle2,
  ArrowRight,
  Lock,
  Activity,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { StoreSettings } from '@/types';

interface MaintenanceExperienceProps {
  settings: StoreSettings;
  previewMode?: boolean;
}

const THEME_CLASSES: Record<
  'cyber-blue' | 'emerald-ops' | 'amber-upgrade',
  {
    glow: string;
    badge: string;
    dot: string;
    bar: string;
    button: string;
    accentText: string;
  }
> = {
  'cyber-blue': {
    glow: 'from-blue-600/20 via-cyan-500/10 to-transparent',
    badge: 'bg-blue-500/10 text-cyan-300 border-cyan-400/30',
    dot: 'bg-cyan-400',
    bar: 'from-blue-600 via-cyan-400 to-blue-500',
    button: 'bg-blue-600 hover:bg-blue-500 shadow-blue-600/30',
    accentText: 'text-cyan-400',
  },
  'emerald-ops': {
    glow: 'from-emerald-600/20 via-teal-500/10 to-transparent',
    badge: 'bg-emerald-500/10 text-emerald-300 border-emerald-400/30',
    dot: 'bg-emerald-400',
    bar: 'from-emerald-600 via-teal-400 to-emerald-500',
    button: 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/30',
    accentText: 'text-emerald-400',
  },
  'amber-upgrade': {
    glow: 'from-amber-500/20 via-orange-500/10 to-transparent',
    badge: 'bg-amber-500/10 text-amber-300 border-amber-400/30',
    dot: 'bg-amber-400',
    bar: 'from-amber-500 via-orange-400 to-amber-500',
    button: 'bg-amber-600 hover:bg-amber-500 shadow-amber-600/30',
    accentText: 'text-amber-400',
  },
};

export function MaintenanceExperience({ settings, previewMode = false }: MaintenanceExperienceProps) {
  const cfg = settings.maintenanceMode;
  const theme = THEME_CLASSES[cfg?.accentTheme || 'cyber-blue'];
  const progress = Math.max(5, Math.min(100, Number(cfg?.progressPercent ?? 78)));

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

  const whatsappNum = (settings.whatsappNumber || settings.supportPhone || '').replace(/[^0-9]/g, '');
  const supportEmail = settings.inquiryEmail || settings.supportEmail || 'support@nextechsystems.ae';

  return (
    <div
      className={cn(
        'relative overflow-hidden bg-[#060A13] text-white flex flex-col justify-between',
        previewMode ? 'rounded-2xl border border-slate-800 p-6 sm:p-8' : 'min-h-screen px-4 sm:px-6 lg:px-8 py-10'
      )}
    >
      {/* Precision Hardware Grid Overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff06_1px,transparent_1px),linear-gradient(to_bottom,#ffffff06_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none" />

      {/* Ambient Glow */}
      <motion.div
        animate={{ opacity: [0.55, 0.85, 0.55], scale: [1, 1.05, 1] }}
        transition={{ repeat: Infinity, duration: 6, ease: 'easeInOut' }}
        className={cn(
          'absolute -top-32 left-1/2 -translate-x-1/2 w-[720px] h-[420px] rounded-full bg-radial pointer-events-none blur-3xl bg-gradient-to-b',
          theme.glow
        )}
      />

      {/* Top Brand Header */}
      <div className="relative z-10 max-w-4xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
            <Cpu className={cn('w-5 h-5', theme.accentText)} />
          </div>
          <div>
            <div className="text-sm font-black tracking-tight text-white">
              {settings.storeName || 'NEXTECH SYSTEMS'}
            </div>
            <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">
              {settings.siteTagline || 'Enterprise Technology Platform'}
            </div>
          </div>
        </div>

        <span
          className={cn(
            'inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono font-bold border backdrop-blur-md',
            theme.badge
          )}
        >
          <span className={cn('w-2 h-2 rounded-full animate-pulse', theme.dot)} />
          <span>SYSTEM UPGRADE IN PROGRESS</span>
        </span>
      </div>

      {/* Main Center Stage */}
      <div className="relative z-10 max-w-3xl w-full mx-auto my-8 sm:my-12 text-center space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="space-y-3"
        >
          <h1 className="font-heading text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight text-white">
            {cfg?.headline || 'Upgrading Our Compute Infrastructure.'}
          </h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            {cfg?.subtitle ||
              'We are deploying faster catalog search, real-time UAE warehouse stock telemetry, and new enterprise hardware drops. We will be back online shortly.'}
          </p>
        </motion.div>

        {/* Live Progress Tracker */}
        <div className="max-w-xl mx-auto bg-white/5 border border-white/10 rounded-2xl p-4 sm:p-5 backdrop-blur-xl text-left space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-semibold text-slate-300 flex items-center gap-1.5">
              <Activity className={cn('w-3.5 h-3.5', theme.accentText)} />
              <span>{cfg?.activeMilestone || 'Synchronizing live SKU inventory & pricing matrix...'}</span>
            </span>
            <span className={cn('font-mono font-black', theme.accentText)}>{progress}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-900 overflow-hidden border border-white/10">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
              className={cn('h-full rounded-full bg-gradient-to-r', theme.bar)}
            />
          </div>
        </div>

        {/* Live Countdown */}
        {cfg?.showCountdown !== false && countdown && !countdown.completed && (
          <div className="flex items-center justify-center gap-3 sm:gap-4">
            {[
              { label: 'Days', value: countdown.days },
              { label: 'Hours', value: countdown.hours },
              { label: 'Minutes', value: countdown.minutes },
              { label: 'Seconds', value: countdown.seconds },
            ].map(unit => (
              <div
                key={unit.label}
                className="w-16 sm:w-20 py-3 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md"
              >
                <div className="text-xl sm:text-2xl font-black font-mono text-white">
                  {String(unit.value).padStart(2, '0')}
                </div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mt-0.5">
                  {unit.label}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* VIP Launch Notification Form */}
        {cfg?.showNotifyForm !== false && (
          <div className="max-w-lg mx-auto">
            {subscribedMsg ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{subscribedMsg}</span>
              </motion.div>
            ) : (
              <form onSubmit={handleNotifySubmit} className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="Enter your email for instant relaunch alert..."
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className={cn(
                    'px-5 py-3 rounded-xl text-white text-xs font-bold shadow-lg flex items-center justify-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer shrink-0',
                    theme.button
                  )}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Saving...' : 'Notify Me When Live'}</span>
                </button>
              </form>
            )}
            {errorMsg && <p className="text-[11px] text-rose-400 mt-1.5">{errorMsg}</p>}
          </div>
        )}

        {/* Urgent Concierge Lifeline */}
        {cfg?.showWhatsAppConcierge !== false && (
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {whatsappNum && (
              <a
                href={`https://wa.me/${whatsappNum}?text=${encodeURIComponent(
                  'Hello NexTech Systems Team, I need urgent hardware procurement assistance during maintenance.'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-white text-xs font-bold flex items-center gap-2 shadow-md transition-all"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp Procurement Desk</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            )}
            <a
              href={`mailto:${supportEmail}?subject=${encodeURIComponent('Urgent Hardware Inquiry')}`}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold flex items-center gap-2 transition-all"
            >
              <Mail className="w-4 h-4" />
              <span>Email Sales Support</span>
            </a>
          </div>
        )}

        {/* Brand Trust Highlights to retain customer confidence */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 text-left">
          {[
            { icon: ShieldCheck, title: 'Official Warranty', desc: 'Factory-sealed GCC enterprise hardware' },
            { icon: Truck, title: 'Express UAE Dispatch', desc: 'Insured same-day courier across Emirates' },
            { icon: Clock, title: '0% Split-in-4 BNPL', desc: 'Tabby & Tamara instant approval at checkout' },
          ].map(card => (
            <div
              key={card.title}
              className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-start gap-2.5"
            >
              <card.icon className={cn('w-4 h-4 shrink-0 mt-0.5', theme.accentText)} />
              <div>
                <div className="text-xs font-bold text-white">{card.title}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{card.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      {!previewMode && (
        <div className="relative z-10 max-w-4xl w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500 border-t border-white/10 pt-4">
          <span>&copy; {new Date().getFullYear()} {settings.storeName || 'NexTech Systems'}. All rights reserved.</span>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors"
          >
            <Lock className="w-3 h-3" />
            <span>Administrator Sign-In</span>
          </Link>
        </div>
      )}
    </div>
  );
}
