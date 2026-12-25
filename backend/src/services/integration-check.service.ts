import {
  ChatbotProvider,
  integrationRepository,
  isMaskedPlaceholder,
} from '../repositories/integration.repository.js';

export interface IntegrationCheckResult {
  provider: 'tabby' | 'tamara' | 'chatbot';
  connected: boolean;
  statusCode?: number;
  latencyMs: number;
  message: string;
  checkedAt: string;
  details?: Record<string, any>;
}

const ALLOWED_TABBY_ORIGINS = ['https://api.tabby.ai'];
const ALLOWED_TAMARA_ORIGINS = ['https://api-sandbox.tamara.co', 'https://api.tamara.co'];

function resolveAllowlistedUrl(rawUrl: string | undefined, allowedOrigins: string[], fallback: string): string {
  try {
    const parsed = new URL((rawUrl || fallback).trim());
    if (allowedOrigins.includes(parsed.origin)) {
      return parsed.origin;
    }
  } catch {
    // Fall back to default origin
  }
  return fallback;
}

export class IntegrationCheckService {
  async checkTabby(overrides?: {
    apiUrl?: string;
    secretKey?: string;
    publicKey?: string;
    merchantCode?: string;
  }): Promise<IntegrationCheckResult> {
    const stored = await integrationRepository.getEffectiveTabbyConfig();
    const secretKey =
      overrides?.secretKey && !isMaskedPlaceholder(overrides.secretKey)
        ? overrides.secretKey.trim()
        : stored.secretKey;
    const baseUrl = resolveAllowlistedUrl(overrides?.apiUrl || stored.apiUrl, ALLOWED_TABBY_ORIGINS, 'https://api.tabby.ai');
    const merchantCode = (overrides?.merchantCode ?? stored.merchantCode) || 'nextech_ae';
    const checkedAt = new Date().toISOString();

    if (!secretKey) {
      return {
        provider: 'tabby',
        connected: false,
        latencyMs: 0,
        message: 'Tabby Secret Key is not configured. Enter your sk_test_... or sk_live_... key and retry.',
        checkedAt,
      };
    }

    const start = Date.now();
    try {
      const response = await fetch(`${baseUrl}/api/v2/payments?limit=1`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(8000),
      });
      const latencyMs = Date.now() - start;

      if (response.ok) {
        const result: IntegrationCheckResult = {
          provider: 'tabby',
          connected: true,
          statusCode: response.status,
          latencyMs,
          message: `Connected to Tabby API (${baseUrl}) for merchant "${merchantCode}" in ${latencyMs}ms.`,
          checkedAt,
          details: { baseUrl, merchantCode },
        };
        await integrationRepository.updateConfig({
          tabby: { lastCheckedAt: checkedAt, lastCheckStatus: 'connected', lastCheckMessage: result.message },
        }).catch(() => {});
        return result;
      }

      const body = await response.json().catch(() => ({}));
      const errDetail = (body as any)?.error || (body as any)?.message || response.statusText;
      const msg =
        response.status === 401 || response.status === 403
          ? `Tabby authentication failed (HTTP ${response.status}): verify your Secret Key.`
          : `Tabby API returned HTTP ${response.status}: ${errDetail}`;

      await integrationRepository.updateConfig({
        tabby: { lastCheckedAt: checkedAt, lastCheckStatus: 'error', lastCheckMessage: msg },
      }).catch(() => {});

      return {
        provider: 'tabby',
        connected: false,
        statusCode: response.status,
        latencyMs,
        message: msg,
        checkedAt,
      };
    } catch (err: any) {
      const latencyMs = Date.now() - start;
      const msg = `Unable to reach Tabby API (${baseUrl}): ${err?.message || 'Network timeout'}`;
      await integrationRepository.updateConfig({
        tabby: { lastCheckedAt: checkedAt, lastCheckStatus: 'error', lastCheckMessage: msg },
      }).catch(() => {});
      return {
        provider: 'tabby',
        connected: false,
        latencyMs,
        message: msg,
        checkedAt,
      };
    }
  }

  async checkTamara(overrides?: {
    apiUrl?: string;
    apiToken?: string;
    environment?: 'sandbox' | 'production';
  }): Promise<IntegrationCheckResult> {
    const stored = await integrationRepository.getEffectiveTamaraConfig();
    const apiToken =
      overrides?.apiToken && !isMaskedPlaceholder(overrides.apiToken)
        ? overrides.apiToken.trim()
        : stored.apiToken;
    const defaultOrigin =
      (overrides?.environment || stored.environment) === 'production'
        ? 'https://api.tamara.co'
        : 'https://api-sandbox.tamara.co';
    const baseUrl = resolveAllowlistedUrl(overrides?.apiUrl || stored.apiUrl, ALLOWED_TAMARA_ORIGINS, defaultOrigin);
    const checkedAt = new Date().toISOString();

    if (!apiToken) {
      return {
        provider: 'tamara',
        connected: false,
        latencyMs: 0,
        message: 'Tamara Merchant API Token is not configured. Enter your token and retry.',
        checkedAt,
      };
    }

    const start = Date.now();
    try {
      const response = await fetch(`${baseUrl}/checkout/payment-types?country=AE&currency=AED`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(8000),
      });
      const latencyMs = Date.now() - start;

      if (response.ok) {
        const result: IntegrationCheckResult = {
          provider: 'tamara',
          connected: true,
          statusCode: response.status,
          latencyMs,
          message: `Connected to Tamara ${baseUrl.includes('sandbox') ? 'Sandbox' : 'Production'} API in ${latencyMs}ms.`,
          checkedAt,
          details: { baseUrl, environment: baseUrl.includes('sandbox') ? 'sandbox' : 'production' },
        };
        await integrationRepository.updateConfig({
          tamara: { lastCheckedAt: checkedAt, lastCheckStatus: 'connected', lastCheckMessage: result.message },
        }).catch(() => {});
        return result;
      }

      const body = await response.json().catch(() => ({}));
      const errDetail = (body as any)?.message || response.statusText;
      const msg =
        response.status === 401 || response.status === 403
          ? `Tamara authentication failed (HTTP ${response.status}): verify your Merchant API Token & environment.`
          : `Tamara API returned HTTP ${response.status}: ${errDetail}`;

      await integrationRepository.updateConfig({
        tamara: { lastCheckedAt: checkedAt, lastCheckStatus: 'error', lastCheckMessage: msg },
      }).catch(() => {});

      return {
        provider: 'tamara',
        connected: false,
        statusCode: response.status,
        latencyMs,
        message: msg,
        checkedAt,
      };
    } catch (err: any) {
      const latencyMs = Date.now() - start;
      const msg = `Unable to reach Tamara API (${baseUrl}): ${err?.message || 'Network timeout'}`;
      await integrationRepository.updateConfig({
        tamara: { lastCheckedAt: checkedAt, lastCheckStatus: 'error', lastCheckMessage: msg },
      }).catch(() => {});
      return {
        provider: 'tamara',
        connected: false,
        latencyMs,
        message: msg,
        checkedAt,
      };
    }
  }

  async checkChatbot(overrides?: {
    provider?: ChatbotProvider;
    model?: string;
    apiKey?: string;
  }): Promise<IntegrationCheckResult> {
    const stored = await integrationRepository.getEffectiveChatbotConfig();
    const provider = overrides?.provider || stored.provider || 'gemini';
    const model = overrides?.model || stored.model;
    const apiKey =
      overrides?.apiKey && !isMaskedPlaceholder(overrides.apiKey)
        ? overrides.apiKey.trim()
        : stored.apiKey;
    const checkedAt = new Date().toISOString();

    if (!apiKey) {
      return {
        provider: 'chatbot',
        connected: false,
        latencyMs: 0,
        message: 'Chatbot AI API Key is not configured. Enter your API key and retry.',
        checkedAt,
      };
    }

    const start = Date.now();
    try {
      let response: Response;
      if (provider === 'openai') {
        response = await fetch('https://api.openai.com/v1/models', {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(8000),
        });
      } else if (provider === 'anthropic') {
        response = await fetch('https://api.anthropic.com/v1/models', {
          method: 'GET',
          headers: {
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(8000),
        });
      } else {
        response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'GET',
            headers: { Accept: 'application/json' },
            signal: AbortSignal.timeout(8000),
          }
        );
      }

      const latencyMs = Date.now() - start;

      if (response.ok) {
        const result: IntegrationCheckResult = {
          provider: 'chatbot',
          connected: true,
          statusCode: response.status,
          latencyMs,
          message: `Connected to ${provider.toUpperCase()} API (${model}) in ${latencyMs}ms.`,
          checkedAt,
          details: { provider, model },
        };
        await integrationRepository.updateConfig({
          chatbot: { lastCheckedAt: checkedAt, lastCheckStatus: 'connected', lastCheckMessage: result.message },
        }).catch(() => {});
        return result;
      }

      const body = await response.json().catch(() => ({}));
      const errDetail = (body as any)?.error?.message || (body as any)?.message || response.statusText;
      const msg =
        response.status === 400 || response.status === 401 || response.status === 403
          ? `${provider.toUpperCase()} API key rejected (HTTP ${response.status}): ${errDetail}`
          : `${provider.toUpperCase()} API returned HTTP ${response.status}: ${errDetail}`;

      await integrationRepository.updateConfig({
        chatbot: { lastCheckedAt: checkedAt, lastCheckStatus: 'error', lastCheckMessage: msg },
      }).catch(() => {});

      return {
        provider: 'chatbot',
        connected: false,
        statusCode: response.status,
        latencyMs,
        message: msg,
        checkedAt,
      };
    } catch (err: any) {
      const latencyMs = Date.now() - start;
      const msg = `Unable to reach ${provider.toUpperCase()} API: ${err?.message || 'Network timeout'}`;
      await integrationRepository.updateConfig({
        chatbot: { lastCheckedAt: checkedAt, lastCheckStatus: 'error', lastCheckMessage: msg },
      }).catch(() => {});
      return {
        provider: 'chatbot',
        connected: false,
        latencyMs,
        message: msg,
        checkedAt,
      };
    }
  }
}

export const integrationCheckService = new IntegrationCheckService();
