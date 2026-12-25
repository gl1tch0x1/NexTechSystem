import { NextRequest, NextResponse } from 'next/server';
import { authorizeAuthoritativeRequestRoles, proxyToBackend } from '@/lib/proxy-helper';
import {
  isMaskedPlaceholder,
  readRawIntegrationsFromMongo,
  saveIntegrationsToMongo,
} from '@/lib/integrations-helper';

const ALLOWED_TABBY_ORIGINS = ['https://api.tabby.ai'];
const ALLOWED_TAMARA_ORIGINS = ['https://api-sandbox.tamara.co', 'https://api.tamara.co'];

function resolveAllowlistedUrl(rawUrl: string | undefined, allowedOrigins: string[], fallback: string): string {
  try {
    const parsed = new URL((rawUrl || fallback).trim());
    if (allowedOrigins.includes(parsed.origin)) return parsed.origin;
  } catch {}
  return fallback;
}

async function runLocalCheck(provider: 'tabby' | 'tamara' | 'chatbot', overrides?: Record<string, any>) {
  const raw = await readRawIntegrationsFromMongo();
  const checkedAt = new Date().toISOString();

  if (provider === 'tabby') {
    const secretKey =
      overrides?.secretKey && !isMaskedPlaceholder(overrides.secretKey)
        ? String(overrides.secretKey).trim()
        : raw.tabby.secretKey || process.env.TABBY_SECRET_KEY || '';
    const baseUrl = resolveAllowlistedUrl(overrides?.apiUrl || raw.tabby.apiUrl, ALLOWED_TABBY_ORIGINS, 'https://api.tabby.ai');
    const merchantCode = (overrides?.merchantCode ?? raw.tabby.merchantCode) || 'nextech_ae';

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
      const res = await fetch(`${baseUrl}/api/v2/payments?limit=1`, {
        headers: { Authorization: `Bearer ${secretKey}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      const latencyMs = Date.now() - start;
      const connected = res.ok;
      const message = connected
        ? `Connected to Tabby API (${baseUrl}) for merchant "${merchantCode}" in ${latencyMs}ms.`
        : `Tabby authentication failed (HTTP ${res.status}): verify your Secret Key.`;
      await saveIntegrationsToMongo({
        tabby: { lastCheckedAt: checkedAt, lastCheckStatus: connected ? 'connected' : 'error', lastCheckMessage: message },
      }).catch(() => {});
      return { provider: 'tabby', connected, statusCode: res.status, latencyMs, message, checkedAt };
    } catch (err: any) {
      const latencyMs = Date.now() - start;
      return { provider: 'tabby', connected: false, latencyMs, message: `Unable to reach Tabby API: ${err?.message || 'Timeout'}`, checkedAt };
    }
  }

  if (provider === 'tamara') {
    const apiToken =
      overrides?.apiToken && !isMaskedPlaceholder(overrides.apiToken)
        ? String(overrides.apiToken).trim()
        : raw.tamara.apiToken || process.env.TAMARA_API_TOKEN || '';
    const defaultOrigin =
      (overrides?.environment || raw.tamara.environment) === 'production'
        ? 'https://api.tamara.co'
        : 'https://api-sandbox.tamara.co';
    const baseUrl = resolveAllowlistedUrl(overrides?.apiUrl || raw.tamara.apiUrl, ALLOWED_TAMARA_ORIGINS, defaultOrigin);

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
      const res = await fetch(`${baseUrl}/checkout/payment-types?country=AE&currency=AED`, {
        headers: { Authorization: `Bearer ${apiToken}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      const latencyMs = Date.now() - start;
      const connected = res.ok;
      const message = connected
        ? `Connected to Tamara ${baseUrl.includes('sandbox') ? 'Sandbox' : 'Production'} API in ${latencyMs}ms.`
        : `Tamara authentication failed (HTTP ${res.status}): verify your Merchant API Token & environment.`;
      await saveIntegrationsToMongo({
        tamara: { lastCheckedAt: checkedAt, lastCheckStatus: connected ? 'connected' : 'error', lastCheckMessage: message },
      }).catch(() => {});
      return { provider: 'tamara', connected, statusCode: res.status, latencyMs, message, checkedAt };
    } catch (err: any) {
      const latencyMs = Date.now() - start;
      return { provider: 'tamara', connected: false, latencyMs, message: `Unable to reach Tamara API: ${err?.message || 'Timeout'}`, checkedAt };
    }
  }

  const aiProvider = (overrides?.provider || raw.chatbot.provider || 'gemini') as 'gemini' | 'openai' | 'anthropic';
  const model = overrides?.model || raw.chatbot.model;
  const envKey =
    aiProvider === 'openai'
      ? process.env.OPENAI_API_KEY
      : aiProvider === 'anthropic'
      ? process.env.ANTHROPIC_API_KEY
      : process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY;
  const apiKey =
    overrides?.apiKey && !isMaskedPlaceholder(overrides.apiKey)
      ? String(overrides.apiKey).trim()
      : raw.chatbot.apiKey || envKey || '';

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
    let res: Response;
    if (aiProvider === 'openai') {
      res = await fetch('https://api.openai.com/v1/models', {
        headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
    } else if (aiProvider === 'anthropic') {
      res = await fetch('https://api.anthropic.com/v1/models', {
        headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
    } else {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
    }
    const latencyMs = Date.now() - start;
    const connected = res.ok;
    const message = connected
      ? `Connected to ${aiProvider.toUpperCase()} API (${model}) in ${latencyMs}ms.`
      : `${aiProvider.toUpperCase()} API key rejected (HTTP ${res.status}).`;
    await saveIntegrationsToMongo({
      chatbot: { lastCheckedAt: checkedAt, lastCheckStatus: connected ? 'connected' : 'error', lastCheckMessage: message },
    }).catch(() => {});
    return { provider: 'chatbot', connected, statusCode: res.status, latencyMs, message, checkedAt };
  } catch (err: any) {
    const latencyMs = Date.now() - start;
    return { provider: 'chatbot', connected: false, latencyMs, message: `Unable to reach ${aiProvider.toUpperCase()} API: ${err?.message || 'Timeout'}`, checkedAt };
  }
}

export async function POST(request: NextRequest) {
  const authError = await authorizeAuthoritativeRequestRoles(request, ['ADMIN']);
  if (authError) return authError;

  let body: any = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: { message: 'Invalid JSON request.' } }, { status: 400 });
  }

  try {
    const upstream = await proxyToBackend(request, '/admin/integrations/check', {
      body: JSON.stringify(body),
    });
    if (upstream.ok) {
      return upstream;
    }
  } catch {
    // Fall back to direct check from Next.js server
  }

  const { provider, overrides } = body || {};
  if (provider === 'all') {
    const [tabby, tamara, chatbot] = await Promise.all([
      runLocalCheck('tabby'),
      runLocalCheck('tamara'),
      runLocalCheck('chatbot'),
    ]);
    return NextResponse.json({ success: true, data: { tabby, tamara, chatbot } });
  }

  if (provider === 'tabby' || provider === 'tamara' || provider === 'chatbot') {
    const result = await runLocalCheck(provider, overrides);
    return NextResponse.json({ success: true, data: result });
  }

  return NextResponse.json(
    { success: false, error: { message: 'Provider must be "tabby", "tamara", "chatbot", or "all".' } },
    { status: 400 }
  );
}
