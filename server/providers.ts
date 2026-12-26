import { GoogleGenAI } from '@google/genai';
import { ALLOWED_MODELS, ALLOWED_THINKING_LEVELS, MAX_SYSTEM_CHARS } from './config.ts';
import {
  PROVIDER_ENDPOINTS,
  getAvailableSlots,
  getProviderSlotStatuses,
  type CredentialSlotPublic,
  type ProviderId,
} from './failover.ts';
import { isSafeHttpsEndpoint, redactSecrets } from './security.ts';

export interface ProviderDescriptor {
  id: ProviderId;
  label: string;
  envKeys: string[];
  model: string;
  recommendedModels: string[];
  endpoint: string;
  configured: boolean;
  supportsCodeMode: boolean;
  supportsSearch: boolean;
  slots: CredentialSlotPublic[];
}

export interface ExternalProviderTarget {
  envKey: string;
  endpoint: string;
  apiKey: string;
  upstreamModel: string;
  label: string;
}

const OPENAI_COMPAT_META: Array<{
  id:
    | 'openai'
    | 'groq'
    | 'deepseek'
    | 'mistral'
    | 'openrouter'
    | 'xai'
    | 'together'
    | 'fireworks'
    | 'cohere'
    | 'perplexity'
    | 'huggingface'
    | 'nvidia'
    | 'cerebras'
    | 'sambanova';
  label: string;
  modelEnv: string;
  defaultModel: string;
  recommendedModels: string[];
  keyBase: string;
}> = [
  {
    id: 'openai',
    label: 'OpenAI (ChatGPT)',
    modelEnv: 'OPENAI_MODEL',
    defaultModel: 'gpt-4o-mini',
    recommendedModels: ['gpt-4o-mini', 'gpt-4o', 'o3-mini', 'o1-mini', 'gpt-4.1-mini'],
    keyBase: 'OPENAI_API_KEY',
  },
  {
    id: 'groq',
    label: 'Groq',
    modelEnv: 'GROQ_MODEL',
    defaultModel: 'llama-3.3-70b-versatile',
    recommendedModels: [
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
      'qwen-qwq-32b',
      'deepseek-r1-distill-llama-70b',
      'mixtral-8x7b-32768',
    ],
    keyBase: 'GROQ_API_KEY',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    modelEnv: 'DEEPSEEK_MODEL',
    defaultModel: 'deepseek-chat',
    recommendedModels: ['deepseek-chat', 'deepseek-reasoner'],
    keyBase: 'DEEPSEEK_API_KEY',
  },
  {
    id: 'mistral',
    label: 'Mistral',
    modelEnv: 'MISTRAL_MODEL',
    defaultModel: 'mistral-small-latest',
    recommendedModels: [
      'mistral-small-latest',
      'mistral-large-latest',
      'codestral-latest',
      'pixtral-large-latest',
    ],
    keyBase: 'MISTRAL_API_KEY',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    modelEnv: 'OPENROUTER_MODEL',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct',
    recommendedModels: [
      'meta-llama/llama-3.3-70b-instruct',
      'anthropic/claude-3.7-sonnet',
      'openai/gpt-4o-mini',
      'deepseek/deepseek-r1',
      'qwen/qwen-2.5-coder-32b-instruct',
    ],
    keyBase: 'OPENROUTER_API_KEY',
  },
  {
    id: 'xai',
    label: 'xAI (Grok)',
    modelEnv: 'XAI_MODEL',
    defaultModel: 'grok-2-latest',
    recommendedModels: ['grok-2-latest', 'grok-3-mini-beta', 'grok-3-beta'],
    keyBase: 'XAI_API_KEY',
  },
  {
    id: 'together',
    label: 'Together AI',
    modelEnv: 'TOGETHER_MODEL',
    defaultModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    recommendedModels: [
      'meta-llama/Llama-3.3-70B-Instruct-Turbo',
      'Qwen/Qwen2.5-Coder-32B-Instruct',
      'deepseek-ai/DeepSeek-V3',
      'deepseek-ai/DeepSeek-R1',
    ],
    keyBase: 'TOGETHER_API_KEY',
  },
  {
    id: 'fireworks',
    label: 'Fireworks AI',
    modelEnv: 'FIREWORKS_MODEL',
    defaultModel: 'accounts/fireworks/models/llama-v3p3-70b-instruct',
    recommendedModels: [
      'accounts/fireworks/models/llama-v3p3-70b-instruct',
      'accounts/fireworks/models/deepseek-v3',
      'accounts/fireworks/models/qwen2p5-coder-32b-instruct',
    ],
    keyBase: 'FIREWORKS_API_KEY',
  },
  {
    id: 'cohere',
    label: 'Cohere',
    modelEnv: 'COHERE_MODEL',
    defaultModel: 'command-a-03-2025',
    recommendedModels: ['command-a-03-2025', 'command-r-plus-08-2024', 'command-r-08-2024'],
    keyBase: 'COHERE_API_KEY',
  },
  {
    id: 'perplexity',
    label: 'Perplexity',
    modelEnv: 'PERPLEXITY_MODEL',
    defaultModel: 'sonar-pro',
    recommendedModels: ['sonar-pro', 'sonar', 'sonar-reasoning', 'sonar-deep-research'],
    keyBase: 'PERPLEXITY_API_KEY',
  },
  {
    id: 'huggingface',
    label: 'Hugging Face',
    modelEnv: 'HF_MODEL',
    defaultModel: 'meta-llama/Llama-3.3-70B-Instruct',
    recommendedModels: [
      'meta-llama/Llama-3.3-70B-Instruct',
      'Qwen/Qwen2.5-Coder-32B-Instruct',
      'deepseek-ai/DeepSeek-R1-Distill-Qwen-32B',
    ],
    keyBase: 'HF_API_KEY',
  },
  {
    id: 'nvidia',
    label: 'NVIDIA NIM',
    modelEnv: 'NVIDIA_MODEL',
    defaultModel: 'meta/llama-3.3-70b-instruct',
    recommendedModels: [
      'meta/llama-3.3-70b-instruct',
      'deepseek-ai/deepseek-r1',
      'qwen/qwen2.5-coder-32b-instruct',
      'nvidia/llama-3.1-nemotron-70b-instruct',
    ],
    keyBase: 'NVIDIA_API_KEY',
  },
  {
    id: 'cerebras',
    label: 'Cerebras',
    modelEnv: 'CEREBRAS_MODEL',
    defaultModel: 'llama-3.3-70b',
    recommendedModels: ['llama-3.3-70b', 'llama3.1-8b', 'qwen-3-32b'],
    keyBase: 'CEREBRAS_API_KEY',
  },
  {
    id: 'sambanova',
    label: 'SambaNova',
    modelEnv: 'SAMBANOVA_MODEL',
    defaultModel: 'Meta-Llama-3.3-70B-Instruct',
    recommendedModels: [
      'Meta-Llama-3.3-70B-Instruct',
      'DeepSeek-R1',
      'DeepSeek-V3-0324',
      'Qwen2.5-Coder-32B-Instruct',
    ],
    keyBase: 'SAMBANOVA_API_KEY',
  },
];

const EXTERNAL_MODEL_SET = new Set<string>([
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

export function isExternalProviderModel(modelId: string): boolean {
  return EXTERNAL_MODEL_SET.has(modelId);
}

export function getProviderStatuses(): ProviderDescriptor[] {
  const customBase = isSafeHttpsEndpoint(process.env.CUSTOM_API_BASE_URL);
  const customModel = process.env.CUSTOM_API_MODEL?.trim() || '';
  const customEndpoint = customBase
    ? customBase.endsWith('/chat/completions')
      ? customBase
      : `${customBase}/chat/completions`
    : '';

  const geminiSlots = getProviderSlotStatuses('gemini');
  const anthropicSlots = getProviderSlotStatuses('anthropic');
  const customSlots = getProviderSlotStatuses('custom');

  const descriptors: ProviderDescriptor[] = [
    {
      id: 'gemini',
      label: 'Google Gemini',
      envKeys: ['GEMINI_API_KEY'],
      model: 'gemini-helium',
      recommendedModels: ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
      endpoint: PROVIDER_ENDPOINTS.gemini,
      configured: geminiSlots.some((s) => s.configured),
      supportsCodeMode: true,
      supportsSearch: true,
      slots: geminiSlots,
    },
    {
      id: 'anthropic',
      label: 'Anthropic (Claude)',
      envKeys: ['ANTHROPIC_API_KEY', 'ANTHROPIC_API_KEY_2', 'ANTHROPIC_API_KEY_3', 'ANTHROPIC_MODEL'],
      model: process.env.ANTHROPIC_MODEL?.trim() || 'claude-3-5-sonnet-latest',
      recommendedModels: [
        'claude-3-5-sonnet-latest',
        'claude-3-7-sonnet-latest',
        'claude-3-5-haiku-latest',
      ],
      endpoint: PROVIDER_ENDPOINTS.anthropic,
      configured: anthropicSlots.some((s) => s.configured),
      supportsCodeMode: false,
      supportsSearch: false,
      slots: anthropicSlots,
    },
  ];

  for (const meta of OPENAI_COMPAT_META) {
    const slots = getProviderSlotStatuses(meta.id);
    descriptors.push({
      id: meta.id,
      label: meta.label,
      envKeys: [meta.keyBase, `${meta.keyBase}_2`, `${meta.keyBase}_3`, meta.modelEnv],
      model: process.env[meta.modelEnv]?.trim() || meta.defaultModel,
      recommendedModels: meta.recommendedModels,
      endpoint: PROVIDER_ENDPOINTS[meta.id],
      configured: slots.some((s) => s.configured),
      supportsCodeMode: false,
      supportsSearch: meta.id === 'perplexity',
      slots,
    });
  }

  descriptors.push({
    id: 'custom',
    label: 'Custom OpenAI-Compatible',
    envKeys: ['CUSTOM_API_KEY', 'CUSTOM_API_KEY_2', 'CUSTOM_API_KEY_3', 'CUSTOM_API_BASE_URL', 'CUSTOM_API_MODEL'],
    model: customModel || 'Not set',
    recommendedModels: customModel ? [customModel] : [],
    endpoint: customEndpoint,
    configured: Boolean(customSlots.some((s) => s.configured) && customEndpoint && customModel),
    supportsCodeMode: false,
    supportsSearch: false,
    slots: customSlots,
  });

  return descriptors;
}

export function sanitizeCustomModelId(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 120) return undefined;
  if (!/^[a-zA-Z0-9._:/-]+$/.test(trimmed)) return undefined;
  return trimmed;
}

export function resolveAnthropicTargets(customModelOverride?: string): ExternalProviderTarget[] {
  const upstreamModel =
    sanitizeCustomModelId(customModelOverride) ||
    process.env.ANTHROPIC_MODEL?.trim() ||
    'claude-3-5-sonnet-latest';
  return getAvailableSlots('anthropic').map((slot) => ({
    envKey: slot.envKey,
    endpoint: PROVIDER_ENDPOINTS.anthropic,
    apiKey: slot.apiKey,
    upstreamModel,
    label: 'Anthropic (Claude)',
  }));
}

export function resolveOpenAiCompatibleTargets(
  modelId: string,
  customModelOverride?: string
): ExternalProviderTarget[] {
  const safeOverride = sanitizeCustomModelId(customModelOverride);
  const matched = OPENAI_COMPAT_META.find((m) => m.id === modelId);
  if (matched) {
    const upstreamModel =
      safeOverride || process.env[matched.modelEnv]?.trim() || matched.defaultModel;
    return getAvailableSlots(matched.id).map((slot) => ({
      envKey: slot.envKey,
      endpoint: PROVIDER_ENDPOINTS[matched.id],
      apiKey: slot.apiKey,
      upstreamModel,
      label: matched.label,
    }));
  }
  if (modelId === 'custom') {
    const base = isSafeHttpsEndpoint(process.env.CUSTOM_API_BASE_URL);
    const upstreamModel = safeOverride || process.env.CUSTOM_API_MODEL?.trim();
    if (!base || !upstreamModel) return [];
    const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
    return getAvailableSlots('custom').map((slot) => ({
      envKey: slot.envKey,
      endpoint,
      apiKey: slot.apiKey,
      upstreamModel,
      label: 'Custom API',
    }));
  }
  return [];
}

export function resolveOpenAiCompatibleTarget(modelId: string): ExternalProviderTarget | null {
  return resolveOpenAiCompatibleTargets(modelId)[0] ?? null;
}

let cachedAi: { key: string; client: GoogleGenAI } | null = null;
let cachedAudioAi: { key: string; client: GoogleGenAI } | null = null;

export function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (cachedAi && cachedAi.key === apiKey) return cachedAi.client;
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  cachedAi = { key: apiKey, client };
  return client;
}

// Speech (TTS) and audio transcription require v1beta
export function getAudioAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (cachedAudioAi && cachedAudioAi.key === apiKey) return cachedAudioAi.client;
  const client = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  cachedAudioAi = { key: apiKey, client };
  return client;
}

export function sanitizeModel(raw: unknown): string {
  return typeof raw === 'string' && ALLOWED_MODELS.has(raw) ? raw : 'gemini-helium';
}

export function sanitizeThinkingLevel(
  raw: unknown,
  model: string
): 'minimal' | 'low' | 'medium' | 'high' | undefined {
  if (typeof raw !== 'string' || !ALLOWED_THINKING_LEVELS.has(raw)) return undefined;
  if (model === 'gemini-3.5-flash-lite' && (raw === 'medium' || raw === 'high')) return 'low';
  if (model === 'gemini-4-hydrogen' && raw === 'minimal') return 'low';
  return raw as 'minimal' | 'low' | 'medium' | 'high';
}

export function sanitizeSystemInstruction(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, MAX_SYSTEM_CHARS);
}

export function formatApiError(err: unknown): { status: number; message: string } {
  const anyErr = err as { status?: number; code?: number; message?: string };
  const status =
    typeof anyErr?.status === 'number'
      ? anyErr.status
      : typeof anyErr?.code === 'number' && anyErr.code >= 400 && anyErr.code < 600
        ? anyErr.code
        : 500;
  const rawMsg = redactSecrets(anyErr?.message || 'Unexpected model API error.');

  if (status === 400 && rawMsg.toLowerCase().includes('api_key')) {
    return {
      status: 400,
      message: 'The configured API key appears invalid. Please check Settings > Secrets.',
    };
  }
  if (status === 403) {
    return {
      status: 403,
      message: 'Permission denied by the model API. Please check your key in Settings > Secrets.',
    };
  }
  if (status === 404) {
    return {
      status: 404,
      message: 'The selected model endpoint was not found. Try switching to Gemini Helium or another configured model.',
    };
  }
  if (status === 429) {
    return {
      status: 429,
      message: 'Rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  if (status === 503 || status === 504) {
    return {
      status,
      message: 'The model service is temporarily busy or timed out. Please retry in a moment.',
    };
  }
  return { status, message: rawMsg };
}

export function extractCitations(steps: unknown): Array<{ url: string; title?: string }> {
  const seen = new Set<string>();
  const sources: Array<{ url: string; title?: string }> = [];
  if (!Array.isArray(steps)) return sources;
  for (const step of steps as Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  }>) {
    if (step?.type !== 'model_output' || !Array.isArray(step.content)) continue;
    for (const block of step.content) {
      if (block?.type !== 'text' || !Array.isArray(block.annotations)) continue;
      for (const ann of block.annotations) {
        if (ann?.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
          try {
            const parsed = new URL(ann.url);
            if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
              seen.add(ann.url);
              sources.push({ url: ann.url, title: ann.title });
            }
          } catch {
            // Skip malformed citation URLs
          }
        }
      }
    }
  }
  return sources;
}
