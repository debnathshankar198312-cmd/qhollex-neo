import express, { Router, type Request, type Response } from 'express';
import {
  FREE_TIER_TTS_MODELS,
  MAX_AUDIO_BODY_SIZE,
  MAX_EMBED_TEXTS,
  MAX_TTS_CHARS,
  MEDIA_RATE_LIMIT,
  REQUEST_TIMEOUT_MS,
} from '../config.ts';
import { formatApiError, getAiClient, getAudioAiClient } from '../providers.ts';
import { createRateLimiter, isPlainObject, verifySameOrigin } from '../security.ts';

export const mediaRouter = Router();

const ALLOWED_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
const ALLOWED_TTS_LANGS = new Set(['en-US', 'en-GB', 'es-ES', 'fr-FR', 'de-DE', 'ja-JP', 'hi-IN', 'zh-CN', 'pt-BR', 'it-IT', 'ko-KR']);
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/mp3',
  'audio/mpeg',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/m4a',
  'audio/aac',
  'audio/flac',
]);

mediaRouter.post(
  '/audio/tts',
  verifySameOrigin,
  createRateLimiter('tts', MEDIA_RATE_LIMIT),
  async (req: Request, res: Response) => {
    const audioAi = getAudioAiClient();
    if (!audioAi) {
      res.status(503).json({
        error: 'Gemini is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }

    const rawText = typeof req.body.text === 'string' ? req.body.text.trim() : '';
    if (!rawText) {
      res.status(400).json({ error: 'Please enter text to synthesize.' });
      return;
    }
    if (rawText.length > MAX_TTS_CHARS) {
      res.status(400).json({
        error: `Text must be ${MAX_TTS_CHARS.toLocaleString()} characters or fewer.`,
      });
      return;
    }

    const rawModel = typeof req.body.model === 'string' ? req.body.model : 'gemini-3.8-flash-lite-tts';
    const model = FREE_TIER_TTS_MODELS.has(rawModel) ? rawModel : 'gemini-3.8-flash-lite-tts';
    const rawVoice = typeof req.body.voice === 'string' ? req.body.voice : 'Kore';
    const voice = ALLOWED_VOICES.has(rawVoice) ? rawVoice : 'Kore';
    const rawLang = typeof req.body.language === 'string' ? req.body.language : 'en-US';
    const language = ALLOWED_TTS_LANGS.has(rawLang) ? rawLang : 'en-US';
    const style =
      typeof req.body.style === 'string' ? req.body.style.trim().slice(0, 160) : '';

    let responded = false;
    const timeoutId = setTimeout(() => {
      if (!responded && !res.headersSent) {
        responded = true;
        res.status(504).json({ error: 'Speech generation timed out. Please try again.' });
      }
    }, REQUEST_TIMEOUT_MS);

    try {
      const contentBlock: Record<string, unknown> = {
        type: 'text',
        text: rawText,
      };
      if (style) {
        contentBlock.annotations = [{ type: 'speech_metadata', style }];
      }

      const interaction = (await audioAi.interactions.create({
        model,
        input: [contentBlock],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language,
              voice,
            },
          ],
        },
        store: false,
      } as Parameters<typeof audioAi.interactions.create>[0])) as {
        output_audio?: { data?: string; mime_type?: string };
        status?: string;
      };

      if (responded) return;
      responded = true;

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({
          error: `No audio returned (${interaction.status ?? 'unknown'}).`,
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
        model,
        voice,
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

mediaRouter.post(
  '/audio/transcribe',
  verifySameOrigin,
  express.json({ limit: MAX_AUDIO_BODY_SIZE }),
  createRateLimiter('transcribe', MEDIA_RATE_LIMIT),
  async (req: Request, res: Response) => {
    const audioAi = getAudioAiClient();
    if (!audioAi) {
      res.status(503).json({
        error: 'Gemini is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }

    const rawData = typeof req.body.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const rawMime = typeof req.body.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : '';
    const mimeType = rawMime === 'audio/mp3' ? 'audio/mpeg' : rawMime === 'audio/x-wav' || rawMime === 'audio/wave' ? 'audio/wav' : rawMime;
    const instruction =
      typeof req.body.instruction === 'string' && req.body.instruction.trim()
        ? req.body.instruction.trim().slice(0, 300)
        : 'Transcribe this audio accurately.';

    if (!rawData) {
      res.status(400).json({ error: 'Audio data is required.' });
      return;
    }
    if (!ALLOWED_AUDIO_MIMES.has(mimeType)) {
      res.status(400).json({ error: `Unsupported audio MIME type: ${rawMime || 'unknown'}` });
      return;
    }

    let responded = false;
    const timeoutId = setTimeout(() => {
      if (!responded && !res.headersSent) {
        responded = true;
        res.status(504).json({ error: 'Transcription timed out. Please try again.' });
      }
    }, REQUEST_TIMEOUT_MS);

    try {
      const interaction = (await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: rawData,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: instruction,
          },
        ],
        store: false,
      } as Parameters<typeof audioAi.interactions.create>[0])) as {
        output_text?: string;
      };

      if (responded) return;
      responded = true;

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        transcript: interaction.output_text || '',
        model: 'gemini-3.5-transcribe',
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

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom > 0 ? Number((dot / denom).toFixed(4)) : 0;
}

mediaRouter.post(
  '/embeddings',
  verifySameOrigin,
  createRateLimiter('embeddings', MEDIA_RATE_LIMIT),
  async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    if (!isPlainObject(req.body) || !Array.isArray(req.body.texts)) {
      res.status(400).json({ error: 'Provide a non-empty array of texts.' });
      return;
    }

    const texts = req.body.texts
      .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      .map((t) => t.trim().slice(0, 2000))
      .slice(0, MAX_EMBED_TEXTS);

    if (texts.length === 0) {
      res.status(400).json({ error: 'At least one non-empty text entry is required.' });
      return;
    }

    try {
      const result = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: texts,
      });

      const embeddings = (result.embeddings ?? []).map((e) => e.values ?? []);
      const dimensions = embeddings[0]?.length ?? 0;
      const similarities: Array<{ aIndex: number; bIndex: number; score: number }> = [];

      if (embeddings.length >= 2) {
        for (let i = 0; i < embeddings.length; i++) {
          for (let j = i + 1; j < embeddings.length; j++) {
            similarities.push({
              aIndex: i,
              bIndex: j,
              score: cosineSimilarity(embeddings[i], embeddings[j]),
            });
          }
        }
        similarities.sort((x, y) => y.score - x.score);
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        model: 'gemini-embedding-2',
        count: embeddings.length,
        dimensions,
        preview: embeddings.map((vec, idx) => ({
          index: idx,
          text: texts[idx].slice(0, 80),
          head: vec.slice(0, 6).map((v) => Number(v.toFixed(4))),
        })),
        similarities: similarities.slice(0, 12),
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  }
);
