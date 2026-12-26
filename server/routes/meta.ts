import { Router, type Request, type Response } from 'express';
import {
  ALLOWED_MODELS,
  CHAT_RATE_LIMIT,
  CODE_RATE_LIMIT,
  FREE_TIER_SPECIALIZED_MODELS,
  MAX_BODY_SIZE,
  MAX_MESSAGE_CHARS,
  MEDIA_RATE_LIMIT,
  REQUEST_TIMEOUT_MS,
} from '../config.ts';
import {
  markSlotDropped,
  markSlotUsed,
  resetDroppedSlots,
  type ProviderId,
} from '../failover.ts';
import {
  getAiClient,
  getProviderStatuses,
  resolveAnthropicTargets,
  resolveOpenAiCompatibleTargets,
} from '../providers.ts';
import { createRateLimiter, isPlainObject, redactSecrets, verifySameOrigin } from '../security.ts';

export const metaRouter = Router();

const VALID_PROVIDERS = new Set<ProviderId>([
  'gemini',
  'openai',
  'anthropic',
  'groq',
  'deepseek',
  'mistral',
  'openrouter',
  'xai',
  'together',
  'fireworks',
  'cohere',
  'perplexity',
  'huggingface',
  'nvidia',
  'cerebras',
  'sambanova',
  'custom',
]);

async function testSingleProvider(
  providerId: ProviderId,
  customModelOverride?: string
): Promise<{ providerId: ProviderId; ok: boolean; latencyMs: number; message: string; status: number }> {
  const startedAt = Date.now();
  try {
    if (providerId === 'gemini') {
      const ai = getAiClient();
      if (!ai) {
        return {
          providerId,
          ok: false,
          latencyMs: Date.now() - startedAt,
          status: 503,
          message: 'GEMINI_API_KEY is not configured in server secrets.',
        };
      }
      await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: 'Reply with OK.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
      });
      markSlotUsed('GEMINI_API_KEY');
      return {
        providerId,
        ok: true,
        latencyMs: Date.now() - startedAt,
        status: 200,
        message: 'Gemini responded successfully.',
      };
    }

    const isAnthropic = providerId === 'anthropic';
    const targets = isAnthropic
      ? resolveAnthropicTargets(customModelOverride)
      : resolveOpenAiCompatibleTargets(providerId, customModelOverride);

    if (targets.length === 0) {
      return {
        providerId,
        ok: false,
        latencyMs: Date.now() - startedAt,
        status: 503,
        message: `${providerId.toUpperCase()} has no configured server secret slot.`,
      };
    }

    let lastStatus = 502;
    let lastError = 'Connection failed.';
    for (const target of targets) {
      const upstreamRes = await fetch(
        target.endpoint,
        isAnthropic
          ? {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-api-key': target.apiKey,
                'anthropic-version': '2023-06-01',
              },
              body: JSON.stringify({
                model: target.upstreamModel,
                max_tokens: 8,
                messages: [{ role: 'user', content: 'OK' }],
              }),
            }
          : {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${target.apiKey}`,
              },
              body: JSON.stringify({
                model: target.upstreamModel,
                messages: [{ role: 'user', content: 'OK' }],
                max_tokens: 4,
                stream: false,
              }),
            }
      );

      if (upstreamRes.ok) {
        markSlotUsed(target.envKey);
        return {
          providerId,
          ok: true,
          latencyMs: Date.now() - startedAt,
          status: 200,
          message: `${target.label} connected via ${target.envKey}.`,
        };
      }

      lastStatus = upstreamRes.status;
      if (upstreamRes.status === 429 || upstreamRes.status === 401) {
        markSlotDropped(target.envKey, upstreamRes.status);
      }
      const bodyText = redactSecrets(await upstreamRes.text().catch(() => ''));
      lastError = bodyText
        ? `HTTP ${upstreamRes.status}: ${bodyText.slice(0, 160)}`
        : `HTTP ${upstreamRes.status}`;
    }

    return {
      providerId,
      ok: false,
      latencyMs: Date.now() - startedAt,
      status: lastStatus,
      message: lastError,
    };
  } catch (err) {
    return {
      providerId,
      ok: false,
      latencyMs: Date.now() - startedAt,
      status: 502,
      message: redactSecrets(err instanceof Error ? err.message : 'Connection test failed.'),
    };
  }
}

metaRouter.get('/health', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    configured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
  });
});

metaRouter.get('/providers', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ providers: getProviderStatuses() });
});

metaRouter.post(
  '/providers/reset-dropped',
  verifySameOrigin,
  (req: Request, res: Response) => {
    const rawProvider = isPlainObject(req.body) ? req.body.providerId : undefined;
    const providerId =
      typeof rawProvider === 'string' && VALID_PROVIDERS.has(rawProvider as ProviderId)
        ? (rawProvider as ProviderId)
        : undefined;
    resetDroppedSlots(providerId);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, providers: getProviderStatuses() });
  }
);

metaRouter.post(
  '/providers/test',
  verifySameOrigin,
  createRateLimiter('provider-test', 12),
  async (req: Request, res: Response) => {
    const rawProvider = isPlainObject(req.body) ? req.body.providerId : undefined;
    if (typeof rawProvider !== 'string' || !VALID_PROVIDERS.has(rawProvider as ProviderId)) {
      res.status(400).json({ error: 'Invalid provider ID.' });
      return;
    }
    const rawCustomModel = isPlainObject(req.body) ? req.body.customModel : undefined;
    const customModelOverride = typeof rawCustomModel === 'string' ? rawCustomModel : undefined;
    const result = await testSingleProvider(rawProvider as ProviderId, customModelOverride);
    res.status(result.ok ? 200 : result.status).json({
      ok: result.ok,
      latencyMs: result.latencyMs,
      ...(result.ok ? { message: result.message } : { error: result.message }),
      providers: getProviderStatuses(),
    });
  }
);

metaRouter.post(
  '/providers/test-all',
  verifySameOrigin,
  createRateLimiter('provider-test-all', 6),
  async (_req: Request, res: Response) => {
    const configured = getProviderStatuses().filter((p) => p.configured);
    const results = await Promise.all(configured.map((p) => testSingleProvider(p.id)));
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: results.every((r) => r.ok),
      tested: results.length,
      results,
      providers: getProviderStatuses(),
    });
  }
);

metaRouter.get('/security/status', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const providers = getProviderStatuses();
  const configuredProvidersCount = providers.filter((p) => p.configured).length;
  const droppedSlotsCount = providers.reduce(
    (sum, p) => sum + p.slots.filter((s) => s.status === 'dropped').length,
    0
  );
  res.json({
    serverKeyConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    originGuard: true,
    secretRedaction: true,
    securityHeaders: true,
    schemaValidation: true,
    configuredProvidersCount,
    droppedSlotsCount,
    rateLimits: {
      chatPerMinute: CHAT_RATE_LIMIT,
      codePerMinute: CODE_RATE_LIMIT,
      mediaPerMinute: MEDIA_RATE_LIMIT,
    },
    maxBodySize: MAX_BODY_SIZE,
    maxMessageChars: MAX_MESSAGE_CHARS,
    requestTimeoutSeconds: Math.round(REQUEST_TIMEOUT_MS / 1000),
    allowedModels: [...Array.from(ALLOWED_MODELS), ...FREE_TIER_SPECIALIZED_MODELS],
    providers,
  });
});
