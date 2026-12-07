'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type NotificationVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: NotificationVariant;
  action?: {
    label: string;
    onClick: () => void;
  };
}

const VARIANT_STYLES: Record<
  NotificationVariant,
  {
    container: string;
    iconWrap: string;
    bar: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  success: {
    container:
      'bg-white/95 dark:bg-slate-900/95 border-emerald-200/90 dark:border-emerald-800/70 shadow-emerald-500/10',
    iconWrap: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20',
    bar: 'bg-emerald-500',
    Icon: CheckCircle2,
  },
  error: {
    container:
      'bg-white/95 dark:bg-slate-900/95 border-rose-200/90 dark:border-rose-800/70 shadow-rose-500/10',
    iconWrap: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border border-rose-500/20',
    bar: 'bg-rose-500',
    Icon: AlertCircle,
  },
  warning: {
    container:
      'bg-white/95 dark:bg-slate-900/95 border-amber-200/90 dark:border-amber-800/70 shadow-amber-500/10',
    iconWrap: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/20',
    bar: 'bg-amber-500',
    Icon: AlertTriangle,
  },
  info: {
    container:
      'bg-white/95 dark:bg-slate-900/95 border-blue-200/90 dark:border-cyan-800/70 shadow-blue-500/10',
    iconWrap: 'bg-blue-500/12 text-blue-600 dark:text-cyan-400 border border-blue-500/20',
    bar: 'bg-blue-600 dark:bg-cyan-400',
    Icon: Info,
  },
};

export function MotionToastViewport({
  toasts,
  onDismiss,
  className,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
  className?: string;
}) {
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className={cn(
        'fixed top-20 right-4 sm:right-6 z-[110] flex flex-col gap-2.5 w-[calc(100vw-2rem)] sm:w-96 pointer-events-none',
        className
      )}
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const variant = toast.variant ?? 'info';
          const styles = VARIANT_STYLES[variant];
          const Icon = styles.Icon;

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: -16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              className={cn(
                'pointer-events-auto relative overflow-hidden rounded-2xl border backdrop-blur-xl shadow-2xl p-3.5 pr-9',
                styles.container
              )}
            >
              <div className="flex items-start gap-3">
                <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5', styles.iconWrap)}>
                  <Icon className="w-4 h-4" />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                    {toast.title}
                  </p>
                  {toast.description && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                      {toast.description}
                    </p>
                  )}
                  {toast.action && (
                    <button
                      type="button"
                      onClick={toast.action.onClick}
                      className="mt-1 inline-flex items-center text-[11px] font-bold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                    >
                      {toast.action.label} &rarr;
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss notification"
                className="absolute top-2.5 right-2.5 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>

              {/* Smooth auto-dismiss progress bar */}
              <motion.div
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: 3.5, ease: 'linear' }}
                style={{ transformOrigin: 'left' }}
                className={cn('absolute bottom-0 left-0 right-0 h-0.5 opacity-80', styles.bar)}
              />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

export function MotionAlert({
  title,
  description,
  variant = 'info',
  className,
}: {
  title: string;
  description?: string;
  variant?: NotificationVariant;
  className?: string;
}) {
  const styles = VARIANT_STYLES[variant];
  const Icon = styles.Icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2 }}
      className={cn(
        'flex items-start gap-3 rounded-2xl border p-3.5 backdrop-blur-md shadow-xs',
        styles.container,
        className
      )}
    >
      <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5', styles.iconWrap)}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold text-slate-900 dark:text-white">{title}</div>
        {description && (
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
            {description}
          </p>
        )}
      </div>
    </motion.div>
  );
}
