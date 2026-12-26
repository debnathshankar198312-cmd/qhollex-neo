import type { NextFunction, Request, Response } from 'express';
import { IS_PROD, MAX_CODE_STEPS, RATE_WINDOW_MS } from './config.ts';

interface RateBucket {
  timestamps: number[];
}

const rateBuckets = new Map<string, RateBucket>();

// Periodically clear stale buckets so memory stays bounded
const cleanupTimer = setInterval(() => {
  const cutoff = Date.now() - RATE_WINDOW_MS;
  for (const [key, bucket] of rateBuckets.entries()) {
    const active = bucket.timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      rateBuckets.delete(key);
    } else {
      bucket.timestamps = active;
    }
  }
}, RATE_WINDOW_MS);
cleanupTimer.unref?.();

export function redactSecrets(input: string): string {
  let out = input;
  const envKeys = [
    process.env.GEMINI_API_KEY,
    process.env.OPENAI_API_KEY,
    process.env.OPENAI_API_KEY_2,
    process.env.OPENAI_API_KEY_3,
    process.env.ANTHROPIC_API_KEY,
    process.env.ANTHROPIC_API_KEY_2,
    process.env.ANTHROPIC_API_KEY_3,
    process.env.GROQ_API_KEY,
    process.env.GROQ_API_KEY_2,
    process.env.GROQ_API_KEY_3,
    process.env.DEEPSEEK_API_KEY,
    process.env.DEEPSEEK_API_KEY_2,
    process.env.DEEPSEEK_API_KEY_3,
    process.env.MISTRAL_API_KEY,
    process.env.MISTRAL_API_KEY_2,
    process.env.MISTRAL_API_KEY_3,
    process.env.OPENROUTER_API_KEY,
    process.env.OPENROUTER_API_KEY_2,
    process.env.OPENROUTER_API_KEY_3,
    process.env.XAI_API_KEY,
    process.env.XAI_API_KEY_2,
    process.env.XAI_API_KEY_3,
    process.env.CUSTOM_API_KEY,
    process.env.CUSTOM_API_KEY_2,
    process.env.CUSTOM_API_KEY_3,
  ];
  for (const raw of envKeys) {
    const key = raw?.trim();
    if (key && key.length >= 6) {
      out = out.split(key).join('[REDACTED]');
    }
  }
  return out
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED_KEY]')
    .replace(/\bsk-[0-9A-Za-z_-]{16,}\b/g, '[REDACTED_KEY]')
    .replace(/\bgsk_[0-9A-Za-z_-]{16,}\b/g, '[REDACTED_KEY]')
    .replace(/\bghp_[0-9A-Za-z]{20,}\b/g, '[REDACTED_TOKEN]')
    .replace(/\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g, '[REDACTED_TOKEN]');
}

export function isSafeHttpsEndpoint(rawUrl: string | undefined): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === '169.254.169.254'
    ) {
      return null;
    }
    return parsed.href.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function createRateLimiter(scope: string, maxRequests: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const bucketKey = `${scope}:${ip}`;
    const now = Date.now();
    const cutoff = now - RATE_WINDOW_MS;
    const bucket = rateBuckets.get(bucketKey) || { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

    const remaining = Math.max(0, maxRequests - bucket.timestamps.length);
    const resetSec = Math.ceil(
      ((bucket.timestamps[0] ?? now) + RATE_WINDOW_MS - now) / 1000
    );

    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Reset', String(Math.max(1, resetSec)));

    if (bucket.timestamps.length >= maxRequests) {
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('Retry-After', String(Math.max(1, resetSec)));
      res.status(429).json({
        error: `Rate limit reached (${maxRequests} requests/minute). Please retry in ${Math.max(1, resetSec)}s.`,
      });
      return;
    }

    bucket.timestamps.push(now);
    rateBuckets.set(bucketKey, bucket);
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, remaining - 1)));
    next();
  };
}

export function verifySameOrigin(req: Request, res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  if (!origin) {
    next();
    return;
  }

  let originHost = '';
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  const forwardedHost = String(req.headers['x-forwarded-host'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const host = String(req.headers.host || '').toLowerCase();
  const allowedHosts = new Set([host, forwardedHost].filter(Boolean));

  if (process.env.APP_URL) {
    try {
      allowedHosts.add(new URL(process.env.APP_URL).host.toLowerCase());
    } catch {
      // Ignore malformed APP_URL
    }
  }

  if (
    !IS_PROD &&
    (originHost.startsWith('localhost:') || originHost.startsWith('127.0.0.1:'))
  ) {
    next();
    return;
  }

  if (!allowedHosts.has(originHost)) {
    res.status(403).json({ error: 'Cross-origin API request blocked.' });
    return;
  }

  next();
}

export function securityHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  next();
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateSteps(rawSteps: unknown): unknown[] | null {
  if (!Array.isArray(rawSteps) || rawSteps.length === 0 || rawSteps.length > MAX_CODE_STEPS) {
    return null;
  }
  const allowedTypes = new Set([
    'user_input',
    'model_output',
    'thought',
    'function_call',
    'function_result',
  ]);
  for (const step of rawSteps) {
    if (!isPlainObject(step) || typeof step.type !== 'string' || !allowedTypes.has(step.type)) {
      return null;
    }
  }
  return rawSteps;
}
