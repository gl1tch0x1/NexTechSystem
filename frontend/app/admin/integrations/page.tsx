'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  KeyRound,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Save,
  Eye,
  EyeOff,
  Activity,
  Bot,
  CreditCard,
  Sparkles,
  Trash2,
  PlugZap,
  Clock,
  Globe,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { ApiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { MotionToastViewport, ToastItem, NotificationVariant } from '@/components/ui/MotionNotification';

interface CheckResult {
  provider: 'tabby' | 'tamara' | 'chatbot';
  connected: boolean;
  statusCode?: number;
  latencyMs: number;
  message: string;
  checkedAt: string;
}

const CHATBOT_MODEL_PRESETS: Record<'gemini' | 'openai' | 'anthropic', string[]> = {
  gemini: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
  openai: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini'],
  anthropic: ['claude-3-5-haiku-latest', 'claude-sonnet-4-20250514'],
};

export default function AdminIntegrationsPage() {
  const { token } = useAuth();
  const [loading, setLoading] = useState(true);
  const [checkingAll, setCheckingAll] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Tabby state
  const [tabbyEnabled, setTabbyEnabled] = useState(false);
  const [tabbyEnv, setTabbyEnv] = useState<'sandbox' | 'production'>('production');
  const [tabbyApiUrl, setTabbyApiUrl] = useState('https://api.tabby.ai');
  const [tabbyMerchantCode, setTabbyMerchantCode] = useState('nextech_ae');
  const [tabbyPublicKey, setTabbyPublicKey] = useState('');
  const [tabbySecretKey, setTabbySecretKey] = useState('');
  const [tabbySecretMasked, setTabbySecretMasked] = useState('');
  const [tabbyHasSecret, setTabbyHasSecret] = useState(false);
  const [showTabbySecret, setShowTabbySecret] = useState(false);
  const [savingTabby, setSavingTabby] = useState(false);
  const [checkingTabby, setCheckingTabby] = useState(false);
  const [tabbyCheck, setTabbyCheck] = useState<CheckResult | null>(null);

  // Tamara state
  const [tamaraEnabled, setTamaraEnabled] = useState(false);
  const [tamaraEnv, setTamaraEnv] = useState<'sandbox' | 'production'>('sandbox');
  const [tamaraApiUrl, setTamaraApiUrl] = useState('https://api-sandbox.tamara.co');
  const [tamaraPublicKey, setTamaraPublicKey] = useState('');
  const [tamaraApiToken, setTamaraApiToken] = useState('');
  const [tamaraApiTokenMasked, setTamaraApiTokenMasked] = useState('');
  const [tamaraHasToken, setTamaraHasToken] = useState(false);
  const [tamaraNotifToken, setTamaraNotifToken] = useState('');
  const [tamaraNotifMasked, setTamaraNotifMasked] = useState('');
  const [tamaraHasNotif, setTamaraHasNotif] = useState(false);
  const [showTamaraToken, setShowTamaraToken] = useState(false);
  const [showTamaraNotif, setShowTamaraNotif] = useState(false);
  const [savingTamara, setSavingTamara] = useState(false);
  const [checkingTamara, setCheckingTamara] = useState(false);
  const [tamaraCheck, setTamaraCheck] = useState<CheckResult | null>(null);

  // Chatbot state
  const [chatbotEnabled, setChatbotEnabled] = useState(false);
  const [chatbotProvider, setChatbotProvider] = useState<'gemini' | 'openai' | 'anthropic'>('gemini');
  const [chatbotModel, setChatbotModel] = useState('gemini-2.5-flash');
  const [chatbotApiKey, setChatbotApiKey] = useState('');
  const [chatbotKeyMasked, setChatbotKeyMasked] = useState('');
  const [chatbotHasKey, setChatbotHasKey] = useState(false);
  const [chatbotSystemPrompt, setChatbotSystemPrompt] = useState('');
  const [showChatbotKey, setShowChatbotKey] = useState(false);
  const [savingChatbot, setSavingChatbot] = useState(false);
  const [checkingChatbot, setCheckingChatbot] = useState(false);
  const [chatbotCheck, setChatbotCheck] = useState<CheckResult | null>(null);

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

  const applyServerState = (data: any) => {
    if (!data) return;
    if (data.tabby) {
      setTabbyEnabled(Boolean(data.tabby.enabled));
      setTabbyEnv(data.tabby.environment === 'sandbox' ? 'sandbox' : 'production');
      setTabbyApiUrl(data.tabby.apiUrl || 'https://api.tabby.ai');
      setTabbyMerchantCode(data.tabby.merchantCode || 'nextech_ae');
      setTabbyPublicKey(data.tabby.publicKey || '');
      setTabbySecretMasked(data.tabby.secretKeyMasked || '');
      setTabbyHasSecret(Boolean(data.tabby.hasSecretKey));
      setTabbySecretKey('');
      if (data.tabby.lastCheckStatus) {
        setTabbyCheck({
          provider: 'tabby',
          connected: data.tabby.lastCheckStatus === 'connected',
          latencyMs: 0,
          message: data.tabby.lastCheckMessage || '',
          checkedAt: data.tabby.lastCheckedAt || '',
        });
      }
    }
    if (data.tamara) {
      setTamaraEnabled(Boolean(data.tamara.enabled));
      setTamaraEnv(data.tamara.environment === 'production' ? 'production' : 'sandbox');
      setTamaraApiUrl(data.tamara.apiUrl || 'https://api-sandbox.tamara.co');
      setTamaraPublicKey(data.tamara.publicKey || '');
      setTamaraApiTokenMasked(data.tamara.apiTokenMasked || '');
      setTamaraHasToken(Boolean(data.tamara.hasApiToken));
      setTamaraNotifMasked(data.tamara.notificationTokenMasked || '');
      setTamaraHasNotif(Boolean(data.tamara.hasNotificationToken));
      setTamaraApiToken('');
      setTamaraNotifToken('');
      if (data.tamara.lastCheckStatus) {
        setTamaraCheck({
          provider: 'tamara',
          connected: data.tamara.lastCheckStatus === 'connected',
          latencyMs: 0,
          message: data.tamara.lastCheckMessage || '',
          checkedAt: data.tamara.lastCheckedAt || '',
        });
      }
    }
    if (data.chatbot) {
      setChatbotEnabled(Boolean(data.chatbot.enabled));
      setChatbotProvider(data.chatbot.provider || 'gemini');
      setChatbotModel(data.chatbot.model || 'gemini-2.5-flash');
      setChatbotKeyMasked(data.chatbot.apiKeyMasked || '');
      setChatbotHasKey(Boolean(data.chatbot.hasApiKey));
      setChatbotSystemPrompt(data.chatbot.systemPrompt || '');
      setChatbotApiKey('');
      if (data.chatbot.lastCheckStatus) {
        setChatbotCheck({
          provider: 'chatbot',
          connected: data.chatbot.lastCheckStatus === 'connected',
          latencyMs: 0,
          message: data.chatbot.lastCheckMessage || '',
          checkedAt: data.chatbot.lastCheckedAt || '',
        });
      }
    }
  };

  const fetchIntegrations = useCallback(async () => {
    try {
      setLoading(true);
      const data = await ApiClient.get<any>('/admin/integrations', { token: token || undefined });
      applyServerState(data);
    } catch (err: any) {
      pushToast('Failed to Load Integrations', err?.message || 'Could not fetch integration settings.', 'error');
    } finally {
      setLoading(false);
    }
  }, [token, pushToast]);

  useEffect(() => {
    if (token) {
      fetchIntegrations();
    }
  }, [token, fetchIntegrations]);

  const handleSaveTabby = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingTabby(true);
      const res = await ApiClient.put<any>(
        '/admin/integrations',
        {
          tabby: {
            enabled: tabbyEnabled,
            environment: tabbyEnv,
            apiUrl: tabbyApiUrl.trim() || 'https://api.tabby.ai',
            merchantCode: tabbyMerchantCode.trim() || 'nextech_ae',
            publicKey: tabbyPublicKey.trim(),
            ...(tabbySecretKey.trim() ? { secretKey: tabbySecretKey.trim() } : {}),
          },
        },
        { token: token || undefined }
      );
      applyServerState(res);
      pushToast('Tabby Settings Saved', 'Tabby BNPL credentials updated securely.', 'success');
    } catch (err: any) {
      pushToast('Save Failed', err?.message || 'Failed to save Tabby settings.', 'error');
    } finally {
      setSavingTabby(false);
    }
  };

  const handleSaveTamara = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingTamara(true);
      const res = await ApiClient.put<any>(
        '/admin/integrations',
        {
          tamara: {
            enabled: tamaraEnabled,
            environment: tamaraEnv,
            apiUrl: tamaraApiUrl.trim() || (tamaraEnv === 'production' ? 'https://api.tamara.co' : 'https://api-sandbox.tamara.co'),
            publicKey: tamaraPublicKey.trim(),
            ...(tamaraApiToken.trim() ? { apiToken: tamaraApiToken.trim() } : {}),
            ...(tamaraNotifToken.trim() ? { notificationToken: tamaraNotifToken.trim() } : {}),
          },
        },
        { token: token || undefined }
      );
      applyServerState(res);
      pushToast('Tamara Settings Saved', 'Tamara BNPL credentials updated securely.', 'success');
    } catch (err: any) {
      pushToast('Save Failed', err?.message || 'Failed to save Tamara settings.', 'error');
    } finally {
      setSavingTamara(false);
    }
  };

  const handleSaveChatbot = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingChatbot(true);
      const res = await ApiClient.put<any>(
        '/admin/integrations',
        {
          chatbot: {
            enabled: chatbotEnabled,
            provider: chatbotProvider,
            model: chatbotModel.trim() || CHATBOT_MODEL_PRESETS[chatbotProvider][0],
            systemPrompt: chatbotSystemPrompt.trim(),
            ...(chatbotApiKey.trim() ? { apiKey: chatbotApiKey.trim() } : {}),
          },
        },
        { token: token || undefined }
      );
      applyServerState(res);
      pushToast('Chatbot Settings Saved', 'AI Storefront Chatbot API key updated securely.', 'success');
    } catch (err: any) {
      pushToast('Save Failed', err?.message || 'Failed to save Chatbot settings.', 'error');
    } finally {
      setSavingChatbot(false);
    }
  };

  const handleClearSecret = async (provider: 'tabby' | 'tamara' | 'chatbot') => {
    try {
      const payload =
        provider === 'tabby'
          ? { tabby: { clearSecretKey: true } }
          : provider === 'tamara'
          ? { tamara: { clearApiToken: true, clearNotificationToken: true } }
          : { chatbot: { clearApiKey: true } };
      const res = await ApiClient.put<any>('/admin/integrations', payload, { token: token || undefined });
      applyServerState(res);
      if (provider === 'tabby') setTabbyCheck(null);
      if (provider === 'tamara') setTamaraCheck(null);
      if (provider === 'chatbot') setChatbotCheck(null);
      pushToast('Credentials Cleared', `Stored ${provider.toUpperCase()} secret key removed.`, 'info');
    } catch (err: any) {
      pushToast('Clear Failed', err?.message || 'Could not clear key.', 'error');
    }
  };

  const handleCheckSetup = async (provider: 'tabby' | 'tamara' | 'chatbot') => {
    const setBusy =
      provider === 'tabby' ? setCheckingTabby : provider === 'tamara' ? setCheckingTamara : setCheckingChatbot;
    const setResult =
      provider === 'tabby' ? setTabbyCheck : provider === 'tamara' ? setTamaraCheck : setChatbotCheck;

    const overrides =
      provider === 'tabby'
        ? {
            apiUrl: tabbyApiUrl,
            merchantCode: tabbyMerchantCode,
            ...(tabbySecretKey.trim() ? { secretKey: tabbySecretKey.trim() } : {}),
          }
        : provider === 'tamara'
        ? {
            environment: tamaraEnv,
            apiUrl: tamaraApiUrl,
            ...(tamaraApiToken.trim() ? { apiToken: tamaraApiToken.trim() } : {}),
          }
        : {
            provider: chatbotProvider,
            model: chatbotModel,
            ...(chatbotApiKey.trim() ? { apiKey: chatbotApiKey.trim() } : {}),
          };

    try {
      setBusy(true);
      const res = await ApiClient.post<CheckResult>(
        '/admin/integrations/check',
        { provider, overrides },
        { token: token || undefined }
      );
      setResult(res);
      pushToast(
        res.connected ? `${provider.toUpperCase()} Connected` : `${provider.toUpperCase()} Check Failed`,
        res.message,
        res.connected ? 'success' : 'error'
      );
    } catch (err: any) {
      const failResult: CheckResult = {
        provider,
        connected: false,
        latencyMs: 0,
        message: err?.message || 'Connection check failed.',
        checkedAt: new Date().toISOString(),
      };
      setResult(failResult);
      pushToast('Check Failed', failResult.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckAll = async () => {
    try {
      setCheckingAll(true);
      const res = await ApiClient.post<{ tabby: CheckResult; tamara: CheckResult; chatbot: CheckResult }>(
        '/admin/integrations/check',
        { provider: 'all' },
        { token: token || undefined }
      );
      if (res?.tabby) setTabbyCheck(res.tabby);
      if (res?.tamara) setTamaraCheck(res.tamara);
      if (res?.chatbot) setChatbotCheck(res.chatbot);
      const okCount = [res?.tabby, res?.tamara, res?.chatbot].filter(r => r?.connected).length;
      pushToast(
        'Setup Verification Complete',
        `${okCount} of 3 integrations connected cleanly.`,
        okCount === 3 ? 'success' : okCount > 0 ? 'info' : 'warning'
      );
    } catch (err: any) {
      pushToast('Verification Error', err?.message || 'Could not run integration checks.', 'error');
    } finally {
      setCheckingAll(false);
    }
  };

  const renderCheckBanner = (result: CheckResult | null) => {
    if (!result) return null;
    return (
      <div
        className={cn(
          'rounded-xl border p-3 text-xs flex items-start gap-2.5 transition-all',
          result.connected
            ? 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300'
            : 'bg-rose-50/90 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/70 text-rose-800 dark:text-rose-300'
        )}
      >
        {result.connected ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        ) : (
          <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
            <span>{result.connected ? 'Connection Verified' : 'Connection Issue Detected'}</span>
            <div className="flex items-center gap-2 font-mono text-[10.5px] opacity-80">
              {result.statusCode ? <span>HTTP {result.statusCode}</span> : null}
              {result.latencyMs > 0 ? <span>{result.latencyMs}ms</span> : null}
            </div>
          </div>
          <p className="text-[11px] leading-relaxed opacity-95">{result.message}</p>
          {result.checkedAt && (
            <div className="text-[10px] font-mono opacity-70 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>Checked {new Date(result.checkedAt).toLocaleString()}</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-blue-600/10 text-blue-600 dark:text-cyan-400 border border-blue-500/20 flex items-center justify-center shrink-0">
            <KeyRound className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
              API Keys & Integrations Hub
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Manage live payment gateway credentials for Tabby and Tamara BNPL alongside your AI Storefront Chatbot API key, and verify connectivity in real time.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={fetchIntegrations}
            disabled={loading}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleCheckAll}
            disabled={checkingAll || loading}
            className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs font-bold shadow-md flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
          >
            <Activity className={cn('w-4 h-4', checkingAll && 'animate-pulse')} />
            <span>{checkingAll ? 'Checking All...' : 'Check All Connections'}</span>
          </button>
        </div>
      </div>

      {/* Summary Health Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            name: 'Tabby BNPL',
            configured: tabbyHasSecret,
            enabled: tabbyEnabled,
            check: tabbyCheck,
            subtitle: `Merchant: ${tabbyMerchantCode || 'nextech_ae'}`,
          },
          {
            name: 'Tamara BNPL',
            configured: tamaraHasToken,
            enabled: tamaraEnabled,
            check: tamaraCheck,
            subtitle: `Env: ${tamaraEnv.toUpperCase()}`,
          },
          {
            name: 'AI Storefront Chatbot',
            configured: chatbotHasKey,
            enabled: chatbotEnabled,
            check: chatbotCheck,
            subtitle: `${chatbotProvider.toUpperCase()} • ${chatbotModel}`,
          },
        ].map(item => (
          <div
            key={item.name}
            className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-2xs"
          >
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{item.name}</div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {item.subtitle}
              </div>
            </div>
            <span
              className={cn(
                'px-2.5 py-1 rounded-full text-[10.5px] font-mono font-bold border shrink-0',
                item.check?.connected
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                  : item.configured
                  ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-cyan-400 border-blue-200 dark:border-blue-800'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              )}
            >
              {item.check?.connected ? 'VERIFIED' : item.configured ? 'KEY SAVED' : 'NOT SET'}
            </span>
          </div>
        ))}
      </div>

      {/* Integration Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. TABBY BNPL */}
        <motion.form
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleSaveTabby}
          className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-5 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center font-black text-sm">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-slate-900 dark:text-white">Tabby BNPL Gateway</h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    4 interest-free installments across UAE & GCC
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={tabbyEnabled}
                  onChange={e => setTabbyEnabled(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-200 dark:bg-slate-700 peer-checked:bg-emerald-500 rounded-full relative transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-4 after:h-4 after:bg-white after:rounded-full after:transition-transform peer-checked:after:translate-x-4" />
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  {tabbyEnabled ? 'Enabled' : 'Disabled'}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Environment</label>
                <select
                  value={tabbyEnv}
                  onChange={e => setTabbyEnv(e.target.value as 'sandbox' | 'production')}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  <option value="production">Production (Live)</option>
                  <option value="sandbox">Sandbox (Test Keys)</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Merchant Code</label>
                <input
                  type="text"
                  value={tabbyMerchantCode}
                  onChange={e => setTabbyMerchantCode(e.target.value)}
                  placeholder="nextech_ae"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">API Base URL</label>
              <div className="relative">
                <Globe className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  value={tabbyApiUrl}
                  onChange={e => setTabbyApiUrl(e.target.value)}
                  placeholder="https://api.tabby.ai"
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Public Key</label>
              <input
                type="text"
                value={tabbyPublicKey}
                onChange={e => setTabbyPublicKey(e.target.value)}
                placeholder="pk_test_... or pk_live_..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  Secret Key {tabbyHasSecret && <span className="text-emerald-600 font-mono">({tabbySecretMasked})</span>}
                </label>
                {tabbyHasSecret && (
                  <button
                    type="button"
                    onClick={() => handleClearSecret('tabby')}
                    className="text-[10.5px] font-semibold text-rose-500 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Clear Key
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showTabbySecret ? 'text' : 'password'}
                  value={tabbySecretKey}
                  onChange={e => setTabbySecretKey(e.target.value)}
                  placeholder={tabbyHasSecret ? 'Leave blank to keep existing Secret Key' : 'sk_test_... or sk_live_...'}
                  className="w-full pl-3 pr-10 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => setShowTabbySecret(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showTabbySecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {renderCheckBanner(tabbyCheck)}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => handleCheckSetup('tabby')}
              disabled={checkingTabby}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <PlugZap className={cn('w-3.5 h-3.5 text-blue-600 dark:text-cyan-400', checkingTabby && 'animate-spin')} />
              <span>{checkingTabby ? 'Checking...' : 'Check Setup'}</span>
            </button>

            <button
              type="submit"
              disabled={savingTabby}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingTabby ? 'Saving...' : 'Save Tabby'}</span>
            </button>
          </div>
        </motion.form>

        {/* 2. TAMARA BNPL */}
        <motion.form
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          onSubmit={handleSaveTamara}
          className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-5 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-violet-500/12 text-violet-600 dark:text-violet-400 border border-violet-500/20 flex items-center justify-center font-black text-sm">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-slate-900 dark:text-white">Tamara BNPL Gateway</h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Split in 4 payments with webhook verification
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={tamaraEnabled}
                  onChange={e => setTamaraEnabled(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-200 dark:bg-slate-700 peer-checked:bg-violet-600 rounded-full relative transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-4 after:h-4 after:bg-white after:rounded-full after:transition-transform peer-checked:after:translate-x-4" />
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  {tamaraEnabled ? 'Enabled' : 'Disabled'}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Environment</label>
                <select
                  value={tamaraEnv}
                  onChange={e => {
                    const env = e.target.value as 'sandbox' | 'production';
                    setTamaraEnv(env);
                    setTamaraApiUrl(env === 'production' ? 'https://api.tamara.co' : 'https://api-sandbox.tamara.co');
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  <option value="sandbox">Sandbox (api-sandbox.tamara.co)</option>
                  <option value="production">Production (api.tamara.co)</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Public Key</label>
                <input
                  type="text"
                  value={tamaraPublicKey}
                  onChange={e => setTamaraPublicKey(e.target.value)}
                  placeholder="Optional widget public key"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">API Base URL</label>
              <div className="relative">
                <Globe className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  value={tamaraApiUrl}
                  onChange={e => setTamaraApiUrl(e.target.value)}
                  placeholder="https://api-sandbox.tamara.co"
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  Merchant API Token {tamaraHasToken && <span className="text-emerald-600 font-mono">({tamaraApiTokenMasked})</span>}
                </label>
                {tamaraHasToken && (
                  <button
                    type="button"
                    onClick={() => handleClearSecret('tamara')}
                    className="text-[10.5px] font-semibold text-rose-500 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Clear Tokens
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showTamaraToken ? 'text' : 'password'}
                  value={tamaraApiToken}
                  onChange={e => setTamaraApiToken(e.target.value)}
                  placeholder={tamaraHasToken ? 'Leave blank to keep existing API Token' : 'Paste Tamara JWT / API Token'}
                  className="w-full pl-3 pr-10 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => setShowTamaraToken(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showTamaraToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                Notification Token (Webhook){' '}
                {tamaraHasNotif && <span className="text-emerald-600 font-mono">({tamaraNotifMasked})</span>}
              </label>
              <div className="relative">
                <input
                  type={showTamaraNotif ? 'text' : 'password'}
                  value={tamaraNotifToken}
                  onChange={e => setTamaraNotifToken(e.target.value)}
                  placeholder={tamaraHasNotif ? 'Leave blank to keep existing Notification Token' : 'Optional webhook verification token'}
                  className="w-full pl-3 pr-10 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => setShowTamaraNotif(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showTamaraNotif ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {renderCheckBanner(tamaraCheck)}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => handleCheckSetup('tamara')}
              disabled={checkingTamara}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-violet-500 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <PlugZap className={cn('w-3.5 h-3.5 text-violet-600 dark:text-violet-400', checkingTamara && 'animate-spin')} />
              <span>{checkingTamara ? 'Checking...' : 'Check Setup'}</span>
            </button>

            <button
              type="submit"
              disabled={savingTamara}
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingTamara ? 'Saving...' : 'Save Tamara'}</span>
            </button>
          </div>
        </motion.form>

        {/* 3. AI STOREFRONT CHATBOT */}
        <motion.form
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          onSubmit={handleSaveChatbot}
          className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-cyan-500/12 text-blue-600 dark:text-cyan-400 border border-cyan-500/20 flex items-center justify-center">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <span>AI Storefront Chatbot</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-cyan-400 border border-blue-200/60 dark:border-blue-800/60">
                    <Sparkles className="w-2.5 h-2.5" /> Live LLM
                  </span>
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Power the floating Hardware Advisor chatbot with Google Gemini, OpenAI, or Anthropic (falls back to catalog advisor if disabled).
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={chatbotEnabled}
                onChange={e => setChatbotEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-200 dark:bg-slate-700 peer-checked:bg-blue-600 rounded-full relative transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-4 after:h-4 after:bg-white after:rounded-full after:transition-transform peer-checked:after:translate-x-4" />
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                {chatbotEnabled ? 'Enabled' : 'Disabled'}
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">AI Provider</label>
              <select
                value={chatbotProvider}
                onChange={e => {
                  const p = e.target.value as 'gemini' | 'openai' | 'anthropic';
                  setChatbotProvider(p);
                  setChatbotModel(CHATBOT_MODEL_PRESETS[p][0]);
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                <option value="gemini">Google Gemini</option>
                <option value="openai">OpenAI (GPT)</option>
                <option value="anthropic">Anthropic (Claude)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Model</label>
              <input
                type="text"
                list="chatbot-model-presets"
                value={chatbotModel}
                onChange={e => setChatbotModel(e.target.value)}
                placeholder={CHATBOT_MODEL_PRESETS[chatbotProvider][0]}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200"
              />
              <datalist id="chatbot-model-presets">
                {CHATBOT_MODEL_PRESETS[chatbotProvider].map(m => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  API Key {chatbotHasKey && <span className="text-emerald-600 font-mono">({chatbotKeyMasked})</span>}
                </label>
                {chatbotHasKey && (
                  <button
                    type="button"
                    onClick={() => handleClearSecret('chatbot')}
                    className="text-[10.5px] font-semibold text-rose-500 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Clear Key
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showChatbotKey ? 'text' : 'password'}
                  value={chatbotApiKey}
                  onChange={e => setChatbotApiKey(e.target.value)}
                  placeholder={chatbotHasKey ? 'Leave blank to keep existing API Key' : 'Paste AI provider API key'}
                  className="w-full pl-3 pr-10 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => setShowChatbotKey(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showChatbotKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
              Custom System Instructions <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <textarea
              rows={2}
              value={chatbotSystemPrompt}
              onChange={e => setChatbotSystemPrompt(e.target.value)}
              placeholder="Optional custom persona, warranty policy, or B2B sales routing instructions..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200"
            />
          </div>

          {renderCheckBanner(chatbotCheck)}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => handleCheckSetup('chatbot')}
              disabled={checkingChatbot}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <PlugZap className={cn('w-3.5 h-3.5 text-blue-600 dark:text-cyan-400', checkingChatbot && 'animate-spin')} />
              <span>{checkingChatbot ? 'Checking...' : 'Check Setup'}</span>
            </button>

            <button
              type="submit"
              disabled={savingChatbot}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingChatbot ? 'Saving...' : 'Save Chatbot'}</span>
            </button>
          </div>
        </motion.form>
      </div>

      <MotionToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
