import { BaseRepository } from './base.repository.js';
import { ENV } from '../config/env.js';

export type IntegrationEnvironment = 'sandbox' | 'production';
export type ChatbotProvider = 'gemini' | 'openai' | 'anthropic';

export interface TabbyIntegrationConfig {
  enabled: boolean;
  environment: IntegrationEnvironment;
  apiUrl: string;
  merchantCode: string;
  publicKey: string;
  secretKey: string;
  lastCheckedAt?: string;
  lastCheckStatus?: 'connected' | 'error';
  lastCheckMessage?: string;
}

export interface TamaraIntegrationConfig {
  enabled: boolean;
  environment: IntegrationEnvironment;
  apiUrl: string;
  publicKey: string;
  apiToken: string;
  notificationToken: string;
  lastCheckedAt?: string;
  lastCheckStatus?: 'connected' | 'error';
  lastCheckMessage?: string;
}

export interface ChatbotIntegrationConfig {
  enabled: boolean;
  provider: ChatbotProvider;
  model: string;
  apiKey: string;
  systemPrompt?: string;
  lastCheckedAt?: string;
  lastCheckStatus?: 'connected' | 'error';
  lastCheckMessage?: string;
}

export interface ApiIntegrationsDoc {
  id: string;
  tabby: TabbyIntegrationConfig;
  tamara: TamaraIntegrationConfig;
  chatbot: ChatbotIntegrationConfig;
  updatedAt?: string;
}

export function maskSecret(value?: string): string {
  if (!value) return '';
  const trimmed = value.trim();
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••••${trimmed.slice(-4)}`;
}

export function isMaskedPlaceholder(value?: string): boolean {
  return typeof value === 'string' && value.includes('••••');
}

export class IntegrationRepository extends BaseRepository<ApiIntegrationsDoc> {
  constructor() {
    super('api_integrations');
  }

  private getDefaultDoc(): ApiIntegrationsDoc {
    const tamaraEnvUrl = ENV.TAMARA_API_URL || 'https://api-sandbox.tamara.co';
    return {
      id: 'global_integrations',
      tabby: {
        enabled: Boolean(ENV.TABBY_SECRET_KEY),
        environment: 'production',
        apiUrl: ENV.TABBY_API_URL || 'https://api.tabby.ai',
        merchantCode: ENV.TABBY_MERCHANT_CODE || 'nextech_ae',
        publicKey: ENV.TABBY_PUBLIC_KEY || '',
        secretKey: '',
      },
      tamara: {
        enabled: Boolean(ENV.TAMARA_API_TOKEN),
        environment: tamaraEnvUrl.includes('sandbox') ? 'sandbox' : 'production',
        apiUrl: tamaraEnvUrl,
        publicKey: ENV.TAMARA_PUBLIC_KEY || '',
        apiToken: '',
        notificationToken: '',
      },
      chatbot: {
        enabled: Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY),
        provider: process.env.OPENAI_API_KEY
          ? 'openai'
          : process.env.ANTHROPIC_API_KEY
          ? 'anthropic'
          : 'gemini',
        model: process.env.OPENAI_API_KEY
          ? 'gpt-4o-mini'
          : process.env.ANTHROPIC_API_KEY
          ? 'claude-3-5-haiku-latest'
          : 'gemini-2.5-flash',
        apiKey: '',
        systemPrompt: '',
      },
    };
  }

  async getRawConfig(): Promise<ApiIntegrationsDoc> {
    const defaults = this.getDefaultDoc();
    const existing = await this.findById('global_integrations');
    if (!existing) {
      return defaults;
    }

    return {
      id: 'global_integrations',
      tabby: { ...defaults.tabby, ...(existing.tabby || {}) },
      tamara: { ...defaults.tamara, ...(existing.tamara || {}) },
      chatbot: { ...defaults.chatbot, ...(existing.chatbot || {}) },
      updatedAt: existing.updatedAt,
    };
  }

  async getEffectiveTabbyConfig() {
    const raw = await this.getRawConfig();
    const secretKey = raw.tabby.secretKey || ENV.TABBY_SECRET_KEY || '';
    return {
      enabled: raw.tabby.enabled ?? Boolean(secretKey),
      environment: raw.tabby.environment || 'production',
      apiUrl: (raw.tabby.apiUrl || ENV.TABBY_API_URL || 'https://api.tabby.ai').replace(/\/$/, ''),
      merchantCode: raw.tabby.merchantCode || ENV.TABBY_MERCHANT_CODE || 'nextech_ae',
      publicKey: raw.tabby.publicKey || ENV.TABBY_PUBLIC_KEY || '',
      secretKey,
    };
  }

  async getEffectiveTamaraConfig() {
    const raw = await this.getRawConfig();
    const apiToken = raw.tamara.apiToken || ENV.TAMARA_API_TOKEN || '';
    const notificationToken = raw.tamara.notificationToken || ENV.TAMARA_NOTIFICATION_TOKEN || '';
    const defaultUrl =
      raw.tamara.environment === 'production'
        ? 'https://api.tamara.co'
        : 'https://api-sandbox.tamara.co';
    return {
      enabled: raw.tamara.enabled ?? Boolean(apiToken),
      environment: raw.tamara.environment || (defaultUrl.includes('sandbox') ? 'sandbox' : 'production'),
      apiUrl: (raw.tamara.apiUrl || ENV.TAMARA_API_URL || defaultUrl).replace(/\/$/, ''),
      publicKey: raw.tamara.publicKey || ENV.TAMARA_PUBLIC_KEY || '',
      apiToken,
      notificationToken,
    };
  }

  async getEffectiveChatbotConfig() {
    const raw = await this.getRawConfig();
    const provider = raw.chatbot.provider || 'gemini';
    const envKey =
      provider === 'openai'
        ? process.env.OPENAI_API_KEY
        : provider === 'anthropic'
        ? process.env.ANTHROPIC_API_KEY
        : process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY;
    const apiKey = raw.chatbot.apiKey || envKey || '';
    const defaultModel =
      provider === 'openai'
        ? 'gpt-4o-mini'
        : provider === 'anthropic'
        ? 'claude-3-5-haiku-latest'
        : 'gemini-2.5-flash';

    return {
      enabled: raw.chatbot.enabled ?? Boolean(apiKey),
      provider,
      model: raw.chatbot.model || defaultModel,
      apiKey,
      systemPrompt: raw.chatbot.systemPrompt || '',
    };
  }

  async getMaskedConfig() {
    const raw = await this.getRawConfig();
    const effectiveTabby = await this.getEffectiveTabbyConfig();
    const effectiveTamara = await this.getEffectiveTamaraConfig();
    const effectiveChatbot = await this.getEffectiveChatbotConfig();

    return {
      tabby: {
        enabled: raw.tabby.enabled,
        environment: raw.tabby.environment,
        apiUrl: raw.tabby.apiUrl,
        merchantCode: raw.tabby.merchantCode,
        publicKey: effectiveTabby.publicKey,
        secretKeyMasked: maskSecret(effectiveTabby.secretKey),
        hasSecretKey: Boolean(effectiveTabby.secretKey),
        usingEnvFallback: !raw.tabby.secretKey && Boolean(ENV.TABBY_SECRET_KEY),
        lastCheckedAt: raw.tabby.lastCheckedAt,
        lastCheckStatus: raw.tabby.lastCheckStatus,
        lastCheckMessage: raw.tabby.lastCheckMessage,
      },
      tamara: {
        enabled: raw.tamara.enabled,
        environment: raw.tamara.environment,
        apiUrl: raw.tamara.apiUrl,
        publicKey: effectiveTamara.publicKey,
        apiTokenMasked: maskSecret(effectiveTamara.apiToken),
        hasApiToken: Boolean(effectiveTamara.apiToken),
        notificationTokenMasked: maskSecret(effectiveTamara.notificationToken),
        hasNotificationToken: Boolean(effectiveTamara.notificationToken),
        usingEnvFallback: !raw.tamara.apiToken && Boolean(ENV.TAMARA_API_TOKEN),
        lastCheckedAt: raw.tamara.lastCheckedAt,
        lastCheckStatus: raw.tamara.lastCheckStatus,
        lastCheckMessage: raw.tamara.lastCheckMessage,
      },
      chatbot: {
        enabled: raw.chatbot.enabled,
        provider: effectiveChatbot.provider,
        model: effectiveChatbot.model,
        apiKeyMasked: maskSecret(effectiveChatbot.apiKey),
        hasApiKey: Boolean(effectiveChatbot.apiKey),
        systemPrompt: effectiveChatbot.systemPrompt || '',
        usingEnvFallback: !raw.chatbot.apiKey && Boolean(effectiveChatbot.apiKey),
        lastCheckedAt: raw.chatbot.lastCheckedAt,
        lastCheckStatus: raw.chatbot.lastCheckStatus,
        lastCheckMessage: raw.chatbot.lastCheckMessage,
      },
      updatedAt: raw.updatedAt,
    };
  }

  async updateConfig(updates: {
    tabby?: Partial<TabbyIntegrationConfig> & { clearSecretKey?: boolean };
    tamara?: Partial<TamaraIntegrationConfig> & { clearApiToken?: boolean; clearNotificationToken?: boolean };
    chatbot?: Partial<ChatbotIntegrationConfig> & { clearApiKey?: boolean };
  }) {
    const existing = await this.getRawConfig();
    const nextDoc: ApiIntegrationsDoc = {
      ...existing,
      id: 'global_integrations',
      updatedAt: new Date().toISOString(),
    };

    if (updates.tabby) {
      const t = updates.tabby;
      let nextSecret = existing.tabby.secretKey;
      if (t.clearSecretKey) {
        nextSecret = '';
      } else if (typeof t.secretKey === 'string' && t.secretKey.trim() && !isMaskedPlaceholder(t.secretKey)) {
        nextSecret = t.secretKey.trim();
      }
      nextDoc.tabby = {
        ...existing.tabby,
        enabled: t.enabled !== undefined ? Boolean(t.enabled) : existing.tabby.enabled,
        environment: t.environment === 'sandbox' ? 'sandbox' : t.environment === 'production' ? 'production' : existing.tabby.environment,
        apiUrl: typeof t.apiUrl === 'string' && t.apiUrl.trim() ? t.apiUrl.trim().replace(/\/$/, '') : existing.tabby.apiUrl,
        merchantCode: typeof t.merchantCode === 'string' ? t.merchantCode.trim() : existing.tabby.merchantCode,
        publicKey: typeof t.publicKey === 'string' ? t.publicKey.trim() : existing.tabby.publicKey,
        secretKey: nextSecret,
        lastCheckedAt: t.lastCheckedAt ?? existing.tabby.lastCheckedAt,
        lastCheckStatus: t.lastCheckStatus ?? existing.tabby.lastCheckStatus,
        lastCheckMessage: t.lastCheckMessage ?? existing.tabby.lastCheckMessage,
      };
    }

    if (updates.tamara) {
      const tm = updates.tamara;
      let nextToken = existing.tamara.apiToken;
      if (tm.clearApiToken) {
        nextToken = '';
      } else if (typeof tm.apiToken === 'string' && tm.apiToken.trim() && !isMaskedPlaceholder(tm.apiToken)) {
        nextToken = tm.apiToken.trim();
      }

      let nextNotif = existing.tamara.notificationToken;
      if (tm.clearNotificationToken) {
        nextNotif = '';
      } else if (
        typeof tm.notificationToken === 'string' &&
        tm.notificationToken.trim() &&
        !isMaskedPlaceholder(tm.notificationToken)
      ) {
        nextNotif = tm.notificationToken.trim();
      }

      const nextEnv =
        tm.environment === 'production'
          ? 'production'
          : tm.environment === 'sandbox'
          ? 'sandbox'
          : existing.tamara.environment;

      nextDoc.tamara = {
        ...existing.tamara,
        enabled: tm.enabled !== undefined ? Boolean(tm.enabled) : existing.tamara.enabled,
        environment: nextEnv,
        apiUrl:
          typeof tm.apiUrl === 'string' && tm.apiUrl.trim()
            ? tm.apiUrl.trim().replace(/\/$/, '')
            : existing.tamara.apiUrl,
        publicKey: typeof tm.publicKey === 'string' ? tm.publicKey.trim() : existing.tamara.publicKey,
        apiToken: nextToken,
        notificationToken: nextNotif,
        lastCheckedAt: tm.lastCheckedAt ?? existing.tamara.lastCheckedAt,
        lastCheckStatus: tm.lastCheckStatus ?? existing.tamara.lastCheckStatus,
        lastCheckMessage: tm.lastCheckMessage ?? existing.tamara.lastCheckMessage,
      };
    }

    if (updates.chatbot) {
      const cb = updates.chatbot;
      let nextKey = existing.chatbot.apiKey;
      if (cb.clearApiKey) {
        nextKey = '';
      } else if (typeof cb.apiKey === 'string' && cb.apiKey.trim() && !isMaskedPlaceholder(cb.apiKey)) {
        nextKey = cb.apiKey.trim();
      }
      const nextProvider: ChatbotProvider =
        cb.provider === 'openai' || cb.provider === 'anthropic' || cb.provider === 'gemini'
          ? cb.provider
          : existing.chatbot.provider;

      nextDoc.chatbot = {
        ...existing.chatbot,
        enabled: cb.enabled !== undefined ? Boolean(cb.enabled) : existing.chatbot.enabled,
        provider: nextProvider,
        model: typeof cb.model === 'string' && cb.model.trim() ? cb.model.trim() : existing.chatbot.model,
        apiKey: nextKey,
        systemPrompt: typeof cb.systemPrompt === 'string' ? cb.systemPrompt.trim() : existing.chatbot.systemPrompt,
        lastCheckedAt: cb.lastCheckedAt ?? existing.chatbot.lastCheckedAt,
        lastCheckStatus: cb.lastCheckStatus ?? existing.chatbot.lastCheckStatus,
        lastCheckMessage: cb.lastCheckMessage ?? existing.chatbot.lastCheckMessage,
      };
    }

    const exists = await this.findById('global_integrations');
    if (exists) {
      await this.update('global_integrations', nextDoc);
    } else {
      await this.create(nextDoc);
    }

    return this.getMaskedConfig();
  }
}

export const integrationRepository = new IntegrationRepository();
