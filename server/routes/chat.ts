import { Router, type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  CHAT_RATE_LIMIT,
  CODE_RATE_LIMIT,
  MAX_CHAT_MESSAGES,
  MAX_CODE_STEPS,
  MAX_IMAGE_BASE64_CHARS,
  MAX_IMAGES_PER_MESSAGE,
  MAX_MESSAGE_CHARS,
  REQUEST_TIMEOUT_MS,
  WORKSPACE_TOOLS,
} from '../config.ts';
import { markSlotDropped, markSlotUsed } from '../failover.ts';
import {
  extractCitations,
  formatApiError,
  getAiClient,
  isExternalProviderModel,
  resolveAnthropicTargets,
  resolveOpenAiCompatibleTargets,
  sanitizeModel,
  sanitizeSystemInstruction,
  sanitizeThinkingLevel,
} from '../providers.ts';
import {
  createRateLimiter,
  isPlainObject,
  redactSecrets,
  validateSteps,
  verifySameOrigin,
} from '../security.ts';

export const chatRouter = Router();

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

interface SanitizedImage {
  mimeType: string;
  data: string;
}

function sanitizeImages(raw: unknown): SanitizedImage[] {
  if (!Array.isArray(raw)) return [];
  const out: SanitizedImage[] = [];
  for (const item of raw) {
    if (out.length >= MAX_IMAGES_PER_MESSAGE) break;
    if (!isPlainObject(item)) continue;
    const mimeType = typeof item.mimeType === 'string' ? item.mimeType.trim().toLowerCase() : '';
    const data = typeof item.data === 'string' ? item.data.trim() : '';
    if (!ALLOWED_IMAGE_MIMES.has(mimeType)) continue;
    if (!data || data.length > MAX_IMAGE_BASE64_CHARS) continue;
    out.push({ mimeType, data });
  }
  return out;
}

chatRouter.post(
  '/chat/stream',
  verifySameOrigin,
  createRateLimiter('chat', CHAT_RATE_LIMIT),
  async (req: Request, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }

    const {
      messages,
      systemInstruction: rawSystem,
      model: rawModel,
      customModel: rawCustomModel,
      thinkingLevel: rawThinking,
      enableSearch,
    } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'At least one message is required.' });
      return;
    }

    const sanitizedMessages = messages
      .filter(
        (m): m is { role: 'user' | 'assistant'; content: string; images?: unknown } =>
          isPlainObject(m) &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string'
      )
      .map((m) => ({
        role: m.role,
        content: m.content,
        images: m.role === 'user' ? sanitizeImages(m.images) : [],
      }))
      .filter((m) => m.content.trim().length > 0 || m.images.length > 0)
      .slice(-MAX_CHAT_MESSAGES);

    if (sanitizedMessages.length === 0) {
      res.status(400).json({ error: 'No valid message content provided.' });
      return;
    }

    if (sanitizedMessages.some((m) => m.content.length > MAX_MESSAGE_CHARS)) {
      res.status(400).json({
        error: `Each message must be ${MAX_MESSAGE_CHARS.toLocaleString()} characters or fewer.`,
      });
      return;
    }

    const model = sanitizeModel(rawModel);
    const customModelOverride = typeof rawCustomModel === 'string' ? rawCustomModel : undefined;
    const thinkingLevel = sanitizeThinkingLevel(rawThinking, model);
    const systemInstruction = sanitizeSystemInstruction(rawSystem);
    const isAnthropicModel = model === 'anthropic';
    const isExternalModel = isExternalProviderModel(model);
    const externalTargets = isAnthropicModel
      ? resolveAnthropicTargets(customModelOverride)
      : isExternalModel
        ? resolveOpenAiCompatibleTargets(model, customModelOverride)
        : [];

    if (isExternalModel && externalTargets.length === 0) {
      res.status(503).json({
        error: `The selected provider (${model}) is not configured on the server. Add its key in the Secrets panel.`,
      });
      return;
    }

    const ai = isExternalModel ? null : getAiClient();
    if (!isExternalModel && !ai) {
      res.status(503).json({
        error: 'Gemini is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let closed = false;
    const upstreamAbort = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
        upstreamAbort.abort();
      }
    });

    const writeEvent = (event: string, data: unknown) => {
      if (!closed && !res.writableEnded) {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      }
    };

    const timeoutId = setTimeout(() => {
      upstreamAbort.abort();
      writeEvent('error', { message: 'Request timed out. Please try again.', status: 504 });
      if (!res.writableEnded) res.end();
    }, REQUEST_TIMEOUT_MS);

    try {
      if (isExternalModel && externalTargets.length > 0) {
        const payloadMessages: Array<{ role: string; content: unknown }> = [];
        if (!isAnthropicModel && systemInstruction) {
          payloadMessages.push({ role: 'system', content: systemInstruction });
        }
        for (const m of sanitizedMessages) {
          if (m.role === 'user' && m.images.length > 0) {
            if (isAnthropicModel) {
              const blocks: Array<Record<string, unknown>> = m.images.map((img) => ({
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: img.mimeType,
                  data: img.data,
                },
              }));
              if (m.content.trim()) {
                blocks.push({ type: 'text', text: m.content });
              }
              payloadMessages.push({ role: 'user', content: blocks });
            } else {
              const blocks: Array<Record<string, unknown>> = [];
              if (m.content.trim()) {
                blocks.push({ type: 'text', text: m.content });
              }
              for (const img of m.images) {
                blocks.push({
                  type: 'image_url',
                  image_url: { url: `data:${img.mimeType};base64,${img.data}` },
                });
              }
              payloadMessages.push({ role: 'user', content: blocks });
            }
          } else {
            payloadMessages.push({ role: m.role, content: m.content });
          }
        }

        let upstreamRes: globalThis.Response | null = null;
        let activeTarget = externalTargets[0];
        let lastError: Error | null = null;

        for (const candidate of externalTargets) {
          if (closed) break;
          activeTarget = candidate;
          const resTry = await fetch(
            candidate.endpoint,
            isAnthropicModel
              ? {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'x-api-key': candidate.apiKey,
                    'anthropic-version': '2023-06-01',
                  },
                  signal: upstreamAbort.signal,
                  body: JSON.stringify({
                    model: candidate.upstreamModel,
                    max_tokens: 4096,
                    ...(systemInstruction ? { system: systemInstruction } : {}),
                    messages: payloadMessages,
                    stream: true,
                  }),
                }
              : {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${candidate.apiKey}`,
                  },
                  signal: upstreamAbort.signal,
                  body: JSON.stringify({
                    model: candidate.upstreamModel,
                    messages: payloadMessages,
                    stream: true,
                  }),
                }
          );

          if (resTry.ok) {
            markSlotUsed(candidate.envKey);
            upstreamRes = resTry;
            break;
          }

          if (resTry.status === 429 || resTry.status === 401) {
            markSlotDropped(candidate.envKey, resTry.status);
          }

          const errText = redactSecrets(await resTry.text().catch(() => ''));
          lastError = Object.assign(
            new Error(
              errText
                ? `${candidate.label} returned HTTP ${resTry.status}: ${errText.slice(0, 220)}`
                : `${candidate.label} returned HTTP ${resTry.status}.`
            ),
            { status: resTry.status }
          );

          if (resTry.status !== 429 && resTry.status !== 401) {
            break;
          }
        }

        if (!upstreamRes) {
          throw lastError ?? new Error(`${activeTarget.label} request failed.`);
        }

        if (!upstreamRes.body) {
          throw new Error(`${activeTarget.label} returned an empty stream.`);
        }

        const reader = upstreamRes.body.getReader();
        const decoder = new TextDecoder();
        let sseBuffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done || closed) break;
          sseBuffer += decoder.decode(value, { stream: true });
          const lines = sseBuffer.split('\n');
          sseBuffer = lines.pop() || '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const rawData = trimmed.slice(5).trim();
            if (!rawData || rawData === '[DONE]') continue;
            try {
              const parsed = JSON.parse(rawData) as {
                type?: string;
                delta?: { type?: string; text?: string };
                choices?: Array<{ delta?: { content?: string } }>;
              };
              const chunk = isAnthropicModel
                ? parsed.type === 'content_block_delta' && parsed.delta?.type === 'text_delta'
                  ? parsed.delta.text
                  : undefined
                : parsed.choices?.[0]?.delta?.content;
              if (typeof chunk === 'string' && chunk.length > 0) {
                writeEvent('delta', { text: chunk });
              }
            } catch {
              // Skip malformed partial SSE frames
            }
          }
        }

        writeEvent('done', { ok: true });
        if (!res.writableEnded) res.end();
        return;
      }

      const input = sanitizedMessages.map((m) => {
        if (m.role === 'user') {
          const contentBlocks: Array<
            | { type: 'text'; text: string }
            | { type: 'image'; mime_type: string; data: string }
          > = [];
          for (const img of m.images) {
            contentBlocks.push({
              type: 'image',
              mime_type: img.mimeType,
              data: img.data,
            });
          }
          if (m.content.trim() || contentBlocks.length === 0) {
            contentBlocks.push({ type: 'text', text: m.content });
          }
          return { type: 'user_input' as const, content: contentBlocks };
        }
        return { type: 'model_output' as const, content: [{ type: 'text' as const, text: m.content }] };
      });

      const params: Record<string, unknown> = {
        model,
        input,
        system_instruction: systemInstruction,
        stream: true,
        store: false,
      };
      if (thinkingLevel) {
        params.generation_config = { thinking_level: thinkingLevel };
      }
      if (enableSearch === true) {
        params.tools = [{ type: 'google_search' }];
      }

      const stream = (await ai!.interactions.create(
        params as Parameters<GoogleGenAI['interactions']['create']>[0]
      )) as unknown as AsyncIterable<{
        event_type?: string;
        delta?: { type?: string; text?: string };
        interaction?: { steps?: unknown[] };
      }>;

      let sources: Array<{ url: string; title?: string }> = [];
      for await (const event of stream) {
        if (closed) break;
        if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
          writeEvent('delta', { text: event.delta.text });
        } else if (event.event_type === 'interaction.completed' && event.interaction?.steps) {
          sources = extractCitations(event.interaction.steps);
        }
      }

      if (sources.length > 0) {
        writeEvent('sources', { sources });
      }
      writeEvent('done', { ok: true });
      if (!res.writableEnded) res.end();
    } catch (err) {
      const formatted = formatApiError(err);
      writeEvent('error', { message: formatted.message, status: formatted.status });
      if (!res.writableEnded) res.end();
    } finally {
      clearTimeout(timeoutId);
    }
  }
);

chatRouter.post(
  '/code/step',
  verifySameOrigin,
  createRateLimiter('code', CODE_RATE_LIMIT),
  async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }

    const {
      steps: rawSteps,
      systemInstruction: rawSystem,
      model: rawModel,
      thinkingLevel: rawThinking,
      enableSearch,
    } = req.body;

    const steps = validateSteps(rawSteps);
    if (!steps) {
      res.status(400).json({
        error: `Interaction steps must be a valid array with 1 to ${MAX_CODE_STEPS} entries.`,
      });
      return;
    }

    const model = sanitizeModel(rawModel);
    const codeModel =
      model === 'gemini-helium' ||
      model === 'gemini-4-hydrogen' ||
      model === 'gemini-3.5-flash-lite'
        ? model
        : 'gemini-helium';
    const thinkingLevel = sanitizeThinkingLevel(rawThinking, codeModel);
    const systemInstruction = sanitizeSystemInstruction(rawSystem);

    let responded = false;
    const timeoutId = setTimeout(() => {
      if (!responded && !res.headersSent) {
        responded = true;
        res.status(504).json({ error: 'Request timed out. Please try again.' });
      }
    }, REQUEST_TIMEOUT_MS);

    try {
      const tools: unknown[] = [...WORKSPACE_TOOLS];
      if (enableSearch === true) {
        tools.push({ type: 'google_search' });
      }

      const params: Record<string, unknown> = {
        model: codeModel,
        input: steps,
        system_instruction: systemInstruction,
        tools,
        store: false,
      };
      if (thinkingLevel) {
        params.generation_config = { thinking_level: thinkingLevel };
      }

      const interaction = (await ai.interactions.create(
        params as Parameters<GoogleGenAI['interactions']['create']>[0]
      )) as {
        output_text?: string;
        steps?: Array<{
          type?: string;
          id?: string;
          name?: string;
          arguments?: Record<string, unknown>;
        }>;
      };

      if (responded) return;
      responded = true;

      const returnedSteps = Array.isArray(interaction.steps) ? interaction.steps : [];
      const functionCalls = returnedSteps
        .filter((s) => s?.type === 'function_call' && s.name)
        .map((s) => ({
          id: s.id || `call_${Date.now()}`,
          name: s.name as string,
          arguments: isPlainObject(s.arguments) ? s.arguments : {},
        }));

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        text: interaction.output_text || '',
        steps: returnedSteps,
        functionCalls,
        sources: extractCitations(returnedSteps),
      });
    } catch (err) {
      if (responded) return;
      responded = true;
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    } finally {
      clearTimeout(timeoutId);
    }
  }
);

chatRouter.post(
  '/chat/title',
  verifySameOrigin,
  createRateLimiter('chat-title', 20),
  async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini is not configured on the server.' });
      return;
    }
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }
    const userText = typeof req.body.userText === 'string' ? req.body.userText.trim().slice(0, 800) : '';
    const assistantText =
      typeof req.body.assistantText === 'string' ? req.body.assistantText.trim().slice(0, 800) : '';
    if (!userText) {
      res.status(400).json({ error: 'userText is required.' });
      return;
    }

    try {
      const interaction = (await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        system_instruction:
          'Generate a concise 3 to 5 word title summarizing this conversation. Return only the plain title text with no quotes, no markdown, and no trailing punctuation.',
        input: `User: ${userText}\nAssistant: ${assistantText}`,
        generation_config: { thinking_level: 'minimal' },
        store: false,
      })) as { output_text?: string };

      const raw = (interaction.output_text || '').replace(/^["'`#\s]+|["'`.!?\s]+$/g, '').trim();
      const title = raw.replace(/\s+/g, ' ').slice(0, 48);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ title: title || userText.slice(0, 40) });
    } catch {
      res.status(200).json({ title: userText.slice(0, 40) });
    }
  }
);

