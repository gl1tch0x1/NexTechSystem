import { getMongoDb } from '@/lib/mongodb';

export type IntegrationEnvironment = 'sandbox' | 'production';
export type ChatbotProvider = 'gemini' | 'openai' | 'anthropic';

export interface StoredIntegrationsDoc {
  id: string;
  tabby: {
    enabled: boolean;
    environment: IntegrationEnvironment;
    apiUrl: string;
    merchantCode: string;
    publicKey: string;
    secretKey: string;
    lastCheckedAt?: string;
    lastCheckStatus?: 'connected' | 'error';
    lastCheckMessage?: string;
  };
  tamara: {
    enabled: boolean;
    environment: IntegrationEnvironment;
    apiUrl: string;
    publicKey: string;
    apiToken: string;
    notificationToken: string;
    lastCheckedAt?: string;
    lastCheckStatus?: 'connected' | 'error';
    lastCheckMessage?: string;
  };
  chatbot: {
    enabled: boolean;
    provider: ChatbotProvider;
    model: string;
    apiKey: string;
    systemPrompt?: string;
    lastCheckedAt?: string;
    lastCheckStatus?: 'connected' | 'error';
    lastCheckMessage?: string;
  };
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

function getDefaultIntegrationsDoc(): StoredIntegrationsDoc {
  return {
    id: 'global_integrations',
    tabby: {
      enabled: Boolean(process.env.TABBY_SECRET_KEY),
      environment: 'production',
      apiUrl: process.env.TABBY_API_URL || 'https://api.tabby.ai',
      merchantCode: process.env.TABBY_MERCHANT_CODE || 'nextech_ae',
      publicKey: process.env.TABBY_PUBLIC_KEY || '',
      secretKey: '',
    },
    tamara: {
      enabled: Boolean(process.env.TAMARA_API_TOKEN),
      environment: (process.env.TAMARA_API_URL || '').includes('sandbox') ? 'sandbox' : 'production',
      apiUrl: process.env.TAMARA_API_URL || 'https://api-sandbox.tamara.co',
      publicKey: process.env.TAMARA_PUBLIC_KEY || '',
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

export async function readRawIntegrationsFromMongo(): Promise<StoredIntegrationsDoc> {
  const defaults = getDefaultIntegrationsDoc();
  try {
    const db = await getMongoDb();
    if (!db) return defaults;
    const doc = await db.collection('api_integrations').findOne({ id: 'global_integrations' });
    if (!doc) return defaults;
    return {
      id: 'global_integrations',
      tabby: { ...defaults.tabby, ...(doc.tabby || {}) },
      tamara: { ...defaults.tamara, ...(doc.tamara || {}) },
      chatbot: { ...defaults.chatbot, ...(doc.chatbot || {}) },
      updatedAt: doc.updatedAt,
    };
  } catch {
    return defaults;
  }
}

export function maskIntegrationsDoc(raw: StoredIntegrationsDoc) {
  const tabbySecret = raw.tabby.secretKey || process.env.TABBY_SECRET_KEY || '';
  const tamaraToken = raw.tamara.apiToken || process.env.TAMARA_API_TOKEN || '';
  const tamaraNotif = raw.tamara.notificationToken || process.env.TAMARA_NOTIFICATION_TOKEN || '';
  const chatbotEnvKey =
    raw.chatbot.provider === 'openai'
      ? process.env.OPENAI_API_KEY
      : raw.chatbot.provider === 'anthropic'
      ? process.env.ANTHROPIC_API_KEY
      : process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY;
  const chatbotKey = raw.chatbot.apiKey || chatbotEnvKey || '';

  return {
    tabby: {
      enabled: raw.tabby.enabled,
      environment: raw.tabby.environment,
      apiUrl: raw.tabby.apiUrl,
      merchantCode: raw.tabby.merchantCode,
      publicKey: raw.tabby.publicKey || process.env.TABBY_PUBLIC_KEY || '',
      secretKeyMasked: maskSecret(tabbySecret),
      hasSecretKey: Boolean(tabbySecret),
      usingEnvFallback: !raw.tabby.secretKey && Boolean(process.env.TABBY_SECRET_KEY),
      lastCheckedAt: raw.tabby.lastCheckedAt,
      lastCheckStatus: raw.tabby.lastCheckStatus,
      lastCheckMessage: raw.tabby.lastCheckMessage,
    },
    tamara: {
      enabled: raw.tamara.enabled,
      environment: raw.tamara.environment,
      apiUrl: raw.tamara.apiUrl,
      publicKey: raw.tamara.publicKey || process.env.TAMARA_PUBLIC_KEY || '',
      apiTokenMasked: maskSecret(tamaraToken),
      hasApiToken: Boolean(tamaraToken),
      notificationTokenMasked: maskSecret(tamaraNotif),
      hasNotificationToken: Boolean(tamaraNotif),
      usingEnvFallback: !raw.tamara.apiToken && Boolean(process.env.TAMARA_API_TOKEN),
      lastCheckedAt: raw.tamara.lastCheckedAt,
      lastCheckStatus: raw.tamara.lastCheckStatus,
      lastCheckMessage: raw.tamara.lastCheckMessage,
    },
    chatbot: {
      enabled: raw.chatbot.enabled,
      provider: raw.chatbot.provider,
      model: raw.chatbot.model,
      apiKeyMasked: maskSecret(chatbotKey),
      hasApiKey: Boolean(chatbotKey),
      systemPrompt: raw.chatbot.systemPrompt || '',
      usingEnvFallback: !raw.chatbot.apiKey && Boolean(chatbotEnvKey),
      lastCheckedAt: raw.chatbot.lastCheckedAt,
      lastCheckStatus: raw.chatbot.lastCheckStatus,
      lastCheckMessage: raw.chatbot.lastCheckMessage,
    },
    updatedAt: raw.updatedAt,
  };
}

export async function saveIntegrationsToMongo(updates: Record<string, any>) {
  const existing = await readRawIntegrationsFromMongo();
  const nextDoc: StoredIntegrationsDoc = {
    ...existing,
    id: 'global_integrations',
    updatedAt: new Date().toISOString(),
  };

  if (updates?.tabby) {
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

  if (updates?.tamara) {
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
    } else if (typeof tm.notificationToken === 'string' && tm.notificationToken.trim() && !isMaskedPlaceholder(tm.notificationToken)) {
      nextNotif = tm.notificationToken.trim();
    }
    nextDoc.tamara = {
      ...existing.tamara,
      enabled: tm.enabled !== undefined ? Boolean(tm.enabled) : existing.tamara.enabled,
      environment: tm.environment === 'production' ? 'production' : tm.environment === 'sandbox' ? 'sandbox' : existing.tamara.environment,
      apiUrl: typeof tm.apiUrl === 'string' && tm.apiUrl.trim() ? tm.apiUrl.trim().replace(/\/$/, '') : existing.tamara.apiUrl,
      publicKey: typeof tm.publicKey === 'string' ? tm.publicKey.trim() : existing.tamara.publicKey,
      apiToken: nextToken,
      notificationToken: nextNotif,
      lastCheckedAt: tm.lastCheckedAt ?? existing.tamara.lastCheckedAt,
      lastCheckStatus: tm.lastCheckStatus ?? existing.tamara.lastCheckStatus,
      lastCheckMessage: tm.lastCheckMessage ?? existing.tamara.lastCheckMessage,
    };
  }

  if (updates?.chatbot) {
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

  const db = await getMongoDb();
  if (db) {
    await db.collection('api_integrations').updateOne(
      { id: 'global_integrations' },
      { $set: nextDoc },
      { upsert: true }
    );
  }

  return maskIntegrationsDoc(nextDoc);
}
