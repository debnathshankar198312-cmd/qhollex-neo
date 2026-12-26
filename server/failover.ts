export type ProviderId =
  | 'gemini'
  | 'openai'
  | 'anthropic'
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
  | 'sambanova'
  | 'custom';

export type SlotHealth = 'active' | 'standby' | 'dropped' | 'unconfigured';

export interface CredentialSlotPublic {
  index: number;
  envKey: string;
  masked: string;
  configured: boolean;
  status: SlotHealth;
  lastErrorCode?: number;
  lastUsedAt?: number;
}

interface SlotState {
  dropped: boolean;
  lastErrorCode?: number;
  lastUsedAt?: number;
}

const slotStates = new Map<string, SlotState>();

const PROVIDER_ENV_SLOTS: Record<ProviderId, string[]> = {
  gemini: ['GEMINI_API_KEY'],
  openai: ['OPENAI_API_KEY', 'OPENAI_API_KEY_2', 'OPENAI_API_KEY_3'],
  anthropic: ['ANTHROPIC_API_KEY', 'ANTHROPIC_API_KEY_2', 'ANTHROPIC_API_KEY_3'],
  groq: ['GROQ_API_KEY', 'GROQ_API_KEY_2', 'GROQ_API_KEY_3'],
  deepseek: ['DEEPSEEK_API_KEY', 'DEEPSEEK_API_KEY_2', 'DEEPSEEK_API_KEY_3'],
  mistral: ['MISTRAL_API_KEY', 'MISTRAL_API_KEY_2', 'MISTRAL_API_KEY_3'],
  openrouter: ['OPENROUTER_API_KEY', 'OPENROUTER_API_KEY_2', 'OPENROUTER_API_KEY_3'],
  xai: ['XAI_API_KEY', 'XAI_API_KEY_2', 'XAI_API_KEY_3'],
  together: ['TOGETHER_API_KEY', 'TOGETHER_API_KEY_2', 'TOGETHER_API_KEY_3'],
  fireworks: ['FIREWORKS_API_KEY', 'FIREWORKS_API_KEY_2', 'FIREWORKS_API_KEY_3'],
  cohere: ['COHERE_API_KEY', 'COHERE_API_KEY_2', 'COHERE_API_KEY_3'],
  perplexity: ['PERPLEXITY_API_KEY', 'PERPLEXITY_API_KEY_2', 'PERPLEXITY_API_KEY_3'],
  huggingface: ['HF_API_KEY', 'HF_API_KEY_2', 'HF_API_KEY_3'],
  nvidia: ['NVIDIA_API_KEY', 'NVIDIA_API_KEY_2', 'NVIDIA_API_KEY_3'],
  cerebras: ['CEREBRAS_API_KEY', 'CEREBRAS_API_KEY_2', 'CEREBRAS_API_KEY_3'],
  sambanova: ['SAMBANOVA_API_KEY', 'SAMBANOVA_API_KEY_2', 'SAMBANOVA_API_KEY_3'],
  custom: ['CUSTOM_API_KEY', 'CUSTOM_API_KEY_2', 'CUSTOM_API_KEY_3'],
};

export const PROVIDER_ENDPOINTS: Record<ProviderId, string> = {
  gemini: 'https://generativelanguage.googleapis.com/v1beta/interactions',
  openai: 'https://api.openai.com/v1/chat/completions',
  anthropic: 'https://api.anthropic.com/v1/messages',
  groq: 'https://api.groq.com/openai/v1/chat/completions',
  deepseek: 'https://api.deepseek.com/chat/completions',
  mistral: 'https://api.mistral.ai/v1/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  xai: 'https://api.x.ai/v1/chat/completions',
  together: 'https://api.together.xyz/v1/chat/completions',
  fireworks: 'https://api.fireworks.ai/inference/v1/chat/completions',
  cohere: 'https://api.cohere.ai/compatibility/v1/chat/completions',
  perplexity: 'https://api.perplexity.ai/chat/completions',
  huggingface: 'https://router.huggingface.co/v1/chat/completions',
  nvidia: 'https://integrate.api.nvidia.com/v1/chat/completions',
  cerebras: 'https://api.cerebras.ai/v1/chat/completions',
  sambanova: 'https://api.sambanova.ai/v1/chat/completions',
  custom: '',
};

function getRawSlotKey(envKey: string): string {
  const val = process.env[envKey];
  return typeof val === 'string' ? val.trim() : '';
}

function getState(envKey: string): SlotState {
  const existing = slotStates.get(envKey);
  if (existing) return existing;
  const fresh: SlotState = { dropped: false };
  slotStates.set(envKey, fresh);
  return fresh;
}

export function getProviderSlotStatuses(providerId: ProviderId): CredentialSlotPublic[] {
  const envKeys = PROVIDER_ENV_SLOTS[providerId] ?? [];
  let assignedActive = false;

  return envKeys.map((envKey, i) => {
    const raw = getRawSlotKey(envKey);
    const configured = raw.length > 0;
    const state = getState(envKey);

    let status: SlotHealth = 'unconfigured';
    if (configured) {
      if (state.dropped) {
        status = 'dropped';
      } else if (!assignedActive) {
        status = 'active';
        assignedActive = true;
      } else {
        status = 'standby';
      }
    }

    return {
      index: i + 1,
      envKey,
      masked: configured ? '••••••••••••••••' : 'Not set',
      configured,
      status,
      lastErrorCode: state.lastErrorCode,
      lastUsedAt: state.lastUsedAt,
    };
  });
}

export function getAvailableSlots(providerId: ProviderId): Array<{ envKey: string; apiKey: string }> {
  const envKeys = PROVIDER_ENV_SLOTS[providerId] ?? [];
  const configured = envKeys
    .map((envKey) => ({ envKey, apiKey: getRawSlotKey(envKey) }))
    .filter((entry) => entry.apiKey.length > 0);

  const healthy = configured.filter((entry) => !getState(entry.envKey).dropped);
  return healthy.length > 0 ? healthy : configured;
}

export function markSlotUsed(envKey: string): void {
  const state = getState(envKey);
  state.lastUsedAt = Date.now();
}

export function markSlotDropped(envKey: string, errorCode: number): void {
  const state = getState(envKey);
  state.dropped = true;
  state.lastErrorCode = errorCode;
  state.lastUsedAt = Date.now();
}

export function resetDroppedSlots(providerId?: ProviderId): void {
  if (providerId) {
    for (const envKey of PROVIDER_ENV_SLOTS[providerId] ?? []) {
      slotStates.set(envKey, { dropped: false });
    }
    return;
  }
  for (const keys of Object.values(PROVIDER_ENV_SLOTS)) {
    for (const envKey of keys) {
      slotStates.set(envKey, { dropped: false });
    }
  }
}
