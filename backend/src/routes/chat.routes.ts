import { Router, Request, Response } from 'express';
import { integrationRepository } from '../repositories/integration.repository.js';
import { productService } from '../services/product.service.js';

const router = Router();

router.post('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];

    if (!message) {
      res.status(400).json({ success: false, error: { message: 'Message is required.' } });
      return;
    }

    const cfg = await integrationRepository.getEffectiveChatbotConfig();
    if (!cfg.enabled || !cfg.apiKey) {
      res.json({ success: true, data: { fallback: true } });
      return;
    }

    // Gather up to 5 relevant catalog items for grounded hardware recommendations
    let catalogSummary = '';
    try {
      const searchResult = await productService.getProducts({ search: message, limit: 5 });
      if (searchResult.products.length > 0) {
        catalogSummary = searchResult.products
          .map(
            p =>
              `- ${p.name} (SKU: ${p.sku}, Price: AED ${(p.salePrice || p.price).toLocaleString()}, Slug: /products/${p.slug}, Stock: ${p.stock})`
          )
          .join('\n');
      }
    } catch {
      // Optional catalog context
    }

    const systemInstruction =
      cfg.systemPrompt ||
      [
        'You are the NexTech Systems Enterprise AI Hardware Advisor (Dubai / UAE / GCC).',
        'Be concise, professional, and accurate about CPUs, GPUs, Servers, Storage, Networking, Tabby/Tamara 4-installment BNPL, UAE 5% VAT, and B2B quotes.',
        catalogSummary ? `Relevant in-stock/catalog hardware:\n${catalogSummary}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

    let reply = '';

    if (cfg.provider === 'openai') {
      const apiRes = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: cfg.model || 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemInstruction },
            ...history.map((m: any) => ({
              role: m.sender === 'user' ? 'user' : 'assistant',
              content: String(m.text || '').slice(0, 1000),
            })),
            { role: 'user', content: message.slice(0, 1500) },
          ],
          max_tokens: 450,
          temperature: 0.4,
        }),
        signal: AbortSignal.timeout(12000),
      });

      if (!apiRes.ok) {
        res.json({ success: true, data: { fallback: true } });
        return;
      }
      const data = (await apiRes.json()) as any;
      reply = data?.choices?.[0]?.message?.content?.trim() || '';
    } else if (cfg.provider === 'anthropic') {
      const apiRes = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': cfg.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: cfg.model || 'claude-3-5-haiku-latest',
          system: systemInstruction,
          messages: [
            ...history.map((m: any) => ({
              role: m.sender === 'user' ? 'user' : 'assistant',
              content: String(m.text || '').slice(0, 1000),
            })),
            { role: 'user', content: message.slice(0, 1500) },
          ],
          max_tokens: 450,
        }),
        signal: AbortSignal.timeout(12000),
      });

      if (!apiRes.ok) {
        res.json({ success: true, data: { fallback: true } });
        return;
      }
      const data = (await apiRes.json()) as any;
      reply = data?.content?.[0]?.text?.trim() || '';
    } else {
      const modelId = cfg.model || 'gemini-2.5-flash';
      const apiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [
              ...history.map((m: any) => ({
                role: m.sender === 'user' ? 'user' : 'model',
                parts: [{ text: String(m.text || '').slice(0, 1000) }],
              })),
              { role: 'user', parts: [{ text: message.slice(0, 1500) }] },
            ],
            generationConfig: { maxOutputTokens: 450, temperature: 0.4 },
          }),
          signal: AbortSignal.timeout(12000),
        }
      );

      if (!apiRes.ok) {
        res.json({ success: true, data: { fallback: true } });
        return;
      }
      const data = (await apiRes.json()) as any;
      reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
    }

    if (!reply) {
      res.json({ success: true, data: { fallback: true } });
      return;
    }

    res.json({
      success: true,
      data: {
        reply,
        provider: cfg.provider,
        model: cfg.model,
        isAiPowered: true,
      },
    });
  } catch {
    res.json({ success: true, data: { fallback: true } });
  }
});

export default router;
