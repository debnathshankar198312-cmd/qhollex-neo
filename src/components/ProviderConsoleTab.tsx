import { useEffect, useState } from 'react';
import { Check, Copy, RefreshCw, ShieldCheck } from 'lucide-react';
import { copyToClipboard } from '../lib/exporters';
import type {
  AppSettings,
  CredentialSlotPublic,
  ModelId,
  ProviderId,
  ProviderStatus,
  SlotHealth,
} from '../types';

interface ProviderConsoleTabProps {
  settings: AppSettings;
  providers: ProviderStatus[];
  onProvidersRefresh: (providers: ProviderStatus[]) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onSaveAndClose: () => void;
}

const DEFAULT_FALLBACK_PROVIDERS: ProviderStatus[] = [
  {
    id: 'gemini',
    label: 'Google Gemini',
    envKeys: ['GEMINI_API_KEY'],
    model: 'gemini-helium',
    recommendedModels: ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/interactions',
    configured: false,
    supportsCodeMode: true,
    supportsSearch: true,
  },
  {
    id: 'openai',
    label: 'OpenAI (ChatGPT)',
    envKeys: ['OPENAI_API_KEY', 'OPENAI_API_KEY_2', 'OPENAI_API_KEY_3', 'OPENAI_MODEL'],
    model: 'gpt-4o-mini',
    recommendedModels: ['gpt-4o-mini', 'gpt-4o', 'o3-mini', 'o1-mini', 'gpt-4.1-mini'],
    endpoint: 'https://api.openai.com/v1/chat/completions',
    configured: false,
    supportsCodeMode: false,
    supportsSearch: false,
  },
  {
    id: 'anthropic',
    label: 'Anthropic (Claude)',
    envKeys: ['ANTHROPIC_API_KEY', 'ANTHROPIC_API_KEY_2', 'ANTHROPIC_API_KEY_3', 'ANTHROPIC_MODEL'],
    model: 'claude-3-5-sonnet-latest',
    recommendedModels: ['claude-3-5-sonnet-latest', 'claude-3-7-sonnet-latest', 'claude-3-5-haiku-latest'],
    endpoint: 'https://api.anthropic.com/v1/messages',
    configured: false,
    supportsCodeMode: false,
    supportsSearch: false,
  },
  {
    id: 'groq',
    label: 'Groq',
    envKeys: ['GROQ_API_KEY', 'GROQ_API_KEY_2', 'GROQ_API_KEY_3', 'GROQ_MODEL'],
    model: 'llama-3.3-70b-versatile',
    recommendedModels: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'qwen-qwq-32b', 'deepseek-r1-distill-llama-70b'],
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    configured: false,
    supportsCodeMode: false,
    supportsSearch: false,
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    envKeys: ['DEEPSEEK_API_KEY', 'DEEPSEEK_API_KEY_2', 'DEEPSEEK_API_KEY_3', 'DEEPSEEK_MODEL'],
    model: 'deepseek-chat',
    recommendedModels: ['deepseek-chat', 'deepseek-reasoner'],
    endpoint: 'https://api.deepseek.com/chat/completions',
    configured: false,
    supportsCodeMode: false,
    supportsSearch: false,
  },
  {
    id: 'mistral',
    label: 'Mistral',
    envKeys: ['MISTRAL_API_KEY', 'MISTRAL_API_KEY_2', 'MISTRAL_API_KEY_3', 'MISTRAL_MODEL'],
    model: 'mistral-small-latest',
    recommendedModels: ['mistral-small-latest', 'mistral-large-latest', 'codestral-latest', 'pixtral-large-latest'],
    endpoint: 'https://api.mistral.ai/v1/chat/completions',
    configured: false,
    supportsCodeMode: false,
    supportsSearch: false,
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    envKeys: ['OPENROUTER_API_KEY', 'OPENROUTER_API_KEY_2', 'OPENROUTER_API_KEY_3', 'OPENROUTER_MODEL'],
    model: 'meta-llama/llama-3.3-70b-instruct',
    recommendedModels: ['meta-llama/llama-3.3-70b-instruct', 'anthropic/claude-3.7-sonnet', 'openai/gpt-4o-mini', 'deepseek/deepseek-r1'],
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    configured: false,
    supportsCodeMode: false,
    supportsSearch: false,
  },
  {
    id: 'xai',
    label: 'xAI (Grok)',
    envKeys: ['XAI_API_KEY', 'XAI_API_KEY_2', 'XAI_API_KEY_3', 'XAI_MODEL'],
    model: 'grok-2-latest',
    recommendedModels: ['grok-2-latest', 'grok-3-mini-beta', 'grok-3-beta'],
    endpoint: 'https://api.x.ai/v1/chat/completions',
    configured: false,
    supportsCodeMode: false,
    supportsSearch: false,
  },
  {
    id: 'together',
    label: 'Together AI',
    envKeys: ['TOGETHER_API_KEY', 'TOGETHER_API_KEY_2', 'TOGETHER_API_KEY_3', 'TOGETHER_MODEL'],
    model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    recommendedModels: ['meta-llama/Llama-3.3-70B-Instruct-Turbo', 'Qwen/Qwen2.5-Coder-32B-Instruct', 'deepseek-ai/DeepSeek-V3'],
    endpoint: 'https://api.together.xyz/v1/chat/completions',
    configured: false,
    supportsCodeMode: false,
    supportsSearch: false,
  },
  {
    id: 'fireworks',
    label: 'Fireworks AI',
    envKeys: ['FIREWORKS_API_KEY', 'FIREWORKS_API_KEY_2', 'FIREWORKS_API_KEY_3', 'FIREWORKS_MODEL'],
    model: 'accounts/fireworks/models/llama-v3p3-70b-instruct',
    recommendedModels: ['accounts/fireworks/models/llama-v3p3-70b-instruct', 'accounts/fireworks/models/deepseek-v3'],
    endpoint: 'https://api.fireworks.ai/inference/v1/chat/completions',
    configured: false,
    supportsCodeMode: false,
    supportsSearch: false,
  },
  {
    id: 'cohere',
    label: 'Cohere',
    envKeys: ['COHERE_API_KEY', 'COHERE_API_KEY_2', 'COHERE_API_KEY_3', 'COHERE_MODEL'],
    model: 'command-a-03-2025',
    recommendedModels: ['command-a-03-2025', 'command-r-plus-08-2024', 'command-r-08-2024'],
    endpoint: 'https://api.cohere.ai/compatibility/v1/chat/completions',
    configured: false,
    supportsCodeMode: false,
    supportsSearch: false,
  },
  {
    id: 'perplexity',
    label: 'Perplexity',
    envKeys: ['PERPLEXITY_API_KEY', 'PERPLEXITY_API_KEY_2', 'PERPLEXITY_API_KEY_3', 'PERPLEXITY_MODEL'],
    model: 'sonar-pro',
    recommendedModels: ['sonar-pro', 'sonar', 'sonar-reasoning', 'sonar-deep-research'],
    endpoint: 'https://api.perplexity.ai/chat/completions',
    configured: false,
    supportsCodeMode: false,
    supportsSearch: true,
  },
  {
    id: 'huggingface',
    label: 'Hugging Face',
    envKeys: ['HF_API_KEY', 'HF_API_KEY_2', 'HF_API_KEY_3', 'HF_MODEL'],
    model: 'meta-llama/Llama-3.3-70B-Instruct',
    recommendedModels: ['meta-llama/Llama-3.3-70B-Instruct', 'Qwen/Qwen2.5-Coder-32B-Instruct'],
    endpoint: 'https://router.huggingface.co/v1/chat/completions',
    configured: false,
    supportsCodeMode: false,
    supportsSearch: false,
  },
  {
    id: 'nvidia',
    label: 'NVIDIA NIM',
    envKeys: ['NVIDIA_API_KEY', 'NVIDIA_API_KEY_2', 'NVIDIA_API_KEY_3', 'NVIDIA_MODEL'],
    model: 'meta/llama-3.3-70b-instruct',
    recommendedModels: ['meta/llama-3.3-70b-instruct', 'deepseek-ai/deepseek-r1', 'qwen/qwen2.5-coder-32b-instruct'],
    endpoint: 'https://integrate.api.nvidia.com/v1/chat/completions',
    configured: false,
    supportsCodeMode: false,
    supportsSearch: false,
  },
  {
    id: 'cerebras',
    label: 'Cerebras',
    envKeys: ['CEREBRAS_API_KEY', 'CEREBRAS_API_KEY_2', 'CEREBRAS_API_KEY_3', 'CEREBRAS_MODEL'],
    model: 'llama-3.3-70b',
    recommendedModels: ['llama-3.3-70b', 'llama3.1-8b', 'qwen-3-32b'],
    endpoint: 'https://api.cerebras.ai/v1/chat/completions',
    configured: false,
    supportsCodeMode: false,
    supportsSearch: false,
  },
  {
    id: 'sambanova',
    label: 'SambaNova',
    envKeys: ['SAMBANOVA_API_KEY', 'SAMBANOVA_API_KEY_2', 'SAMBANOVA_API_KEY_3', 'SAMBANOVA_MODEL'],
    model: 'Meta-Llama-3.3-70B-Instruct',
    recommendedModels: ['Meta-Llama-3.3-70B-Instruct', 'DeepSeek-R1', 'DeepSeek-V3-0324'],
    endpoint: 'https://api.sambanova.ai/v1/chat/completions',
    configured: false,
    supportsCodeMode: false,
    supportsSearch: false,
  },
  {
    id: 'custom',
    label: 'Custom OpenAI-Compatible',
    envKeys: ['CUSTOM_API_KEY', 'CUSTOM_API_KEY_2', 'CUSTOM_API_KEY_3', 'CUSTOM_API_BASE_URL', 'CUSTOM_API_MODEL'],
    model: 'Not set',
    recommendedModels: [],
    endpoint: '',
    configured: false,
    supportsCodeMode: false,
    supportsSearch: false,
  },
];

function modelToProvider(model: ModelId): ProviderId {
  if (
    model === 'gemini-helium' ||
    model === 'gemini-4-hydrogen' ||
    model === 'gemini-3.5-flash-lite'
  ) {
    return 'gemini';
  }
  return model;
}

function getSlotBadge(status: SlotHealth, errorCode?: number) {
  if (status === 'active') {
    return {
      text: 'Active',
      className: 'bg-[#8B5CF6]/20 text-[#6D28D9] dark:text-[#C4B5FD] border border-[#8B5CF6]/40',
    };
  }
  if (status === 'standby') {
    return {
      text: 'Standby',
      className: 'bg-[#EAE8F5] dark:bg-[#232238] text-[#55526B] dark:text-[#9D9AB5] border border-[#D4CFE8] dark:border-[#34324E]',
    };
  }
  if (status === 'dropped') {
    return {
      text: errorCode ? `Dropped (${errorCode})` : 'Dropped',
      className: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/35',
    };
  }
  return {
    text: 'Not set',
    className: 'bg-[#F0EEF8] dark:bg-[#19182C] text-[#7B7894] dark:text-[#787594] border border-[#DFDCEB] dark:border-[#2A2842]',
  };
}

export function ProviderConsoleTab({
  settings,
  providers,
  onProvidersRefresh,
  onUpdateSettings,
  onSaveAndClose,
}: ProviderConsoleTabProps) {
  const list = providers.length > 0 ? providers : DEFAULT_FALLBACK_PROVIDERS;
  const [selectedProviderId, setSelectedProviderId] = useState<ProviderId>(() =>
    modelToProvider(settings.model)
  );
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileDraft, setProfileDraft] = useState(settings.profileName || 'Workspace');
  const [geminiModelDraft, setGeminiModelDraft] = useState<
    'gemini-helium' | 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite'
  >(() =>
    settings.model === 'gemini-4-hydrogen' || settings.model === 'gemini-3.5-flash-lite'
      ? settings.model
      : 'gemini-helium'
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [customModelDraft, setCustomModelDraft] = useState<string>(
    () => settings.customModelIds?.[modelToProvider(settings.model)] || ''
  );
  const [testing, setTesting] = useState(false);
  const [testingAll, setTestingAll] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [providerFilter, setProviderFilter] = useState('');
  const [testAllResults, setTestAllResults] = useState<
    Array<{ providerId: ProviderId; ok: boolean; latencyMs: number; message: string }> | null
  >(null);
  const [testFeedback, setTestFeedback] = useState<{
    ok: boolean;
    message: string;
    latencyMs?: number;
  } | null>(null);

  useEffect(() => {
    setProfileDraft(settings.profileName || 'Workspace');
  }, [settings.profileName]);

  const configuredCount = list.filter((p) => p.configured).length;
  const filteredProviders = providerFilter.trim()
    ? list.filter(
        (p) =>
          p.label.toLowerCase().includes(providerFilter.toLowerCase()) ||
          p.id.toLowerCase().includes(providerFilter.toLowerCase()) ||
          p.model.toLowerCase().includes(providerFilter.toLowerCase())
      )
    : list;

  const handleTestAll = async () => {
    setTestingAll(true);
    setTestFeedback(null);
    setTestAllResults(null);
    try {
      const res = await fetch('/api/providers/test-all', { method: 'POST' });
      const data = (await res.json()) as {
        tested?: number;
        results?: Array<{ providerId: ProviderId; ok: boolean; latencyMs: number; message: string }>;
        providers?: ProviderStatus[];
      };
      if (Array.isArray(data.providers)) onProvidersRefresh(data.providers);
      if (Array.isArray(data.results)) {
        setTestAllResults(data.results);
      } else {
        setTestFeedback({ ok: false, message: 'No configured providers responded.' });
      }
    } catch {
      setTestFeedback({ ok: false, message: 'Unable to test all providers right now.' });
    } finally {
      setTestingAll(false);
    }
  };

  const activeProvider = list.find((p) => p.id === selectedProviderId) ?? list[0];
  const slots: CredentialSlotPublic[] =
    activeProvider.slots && activeProvider.slots.length > 0
      ? activeProvider.slots
      : activeProvider.envKeys
          .filter((k) => k.includes('API_KEY'))
          .map((envKey, idx) => ({
            index: idx + 1,
            envKey,
            masked: 'Not set',
            configured: false,
            status: 'unconfigured',
          }));

  const hasDropped = slots.some((s) => s.status === 'dropped');
  const displayName = settings.profileName.trim() || 'Workspace';
  const initial = displayName[0]?.toUpperCase() || 'Q';

  const handleCopy = (envName: string) => {
    copyToClipboard(envName);
    setCopiedKey(envName);
    window.setTimeout(() => {
      setCopiedKey((curr) => (curr === envName ? null : curr));
    }, 1500);
  };

  const handleResetDropped = async () => {
    setResetting(true);
    setTestFeedback(null);
    try {
      const res = await fetch('/api/providers/reset-dropped', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerId: selectedProviderId }),
      });
      const data = (await res.json()) as { providers?: ProviderStatus[] };
      if (Array.isArray(data.providers)) {
        onProvidersRefresh(data.providers);
      }
      setTestFeedback({ ok: true, message: 'Dropped slots reset to healthy.' });
    } catch {
      setTestFeedback({ ok: false, message: 'Unable to reset dropped slots right now.' });
    } finally {
      setResetting(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestFeedback(null);
    try {
      const res = await fetch('/api/providers/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId: selectedProviderId,
          customModel:
            selectedProviderId !== 'gemini' && customModelDraft.trim()
              ? customModelDraft.trim()
              : undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        latencyMs?: number;
        message?: string;
        error?: string;
        providers?: ProviderStatus[];
      };
      if (Array.isArray(data.providers)) {
        onProvidersRefresh(data.providers);
      }
      if (res.ok && data.ok) {
        setTestFeedback({
          ok: true,
          latencyMs: data.latencyMs,
          message: data.message || 'Connection verified.',
        });
      } else {
        setTestFeedback({
          ok: false,
          message: data.error || `Connection check failed (HTTP ${res.status}).`,
        });
      }
    } catch (err) {
      setTestFeedback({
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to reach server test endpoint.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = () => {
    const nextModel: ModelId =
      selectedProviderId === 'gemini' ? geminiModelDraft : selectedProviderId;
    const nextCustomModels: Partial<Record<ProviderId, string>> = {
      ...(settings.customModelIds || {}),
    };
    if (selectedProviderId !== 'gemini') {
      const trimmed = customModelDraft.trim();
      if (trimmed) nextCustomModels[selectedProviderId] = trimmed;
      else delete nextCustomModels[selectedProviderId];
    }
    const patch: Partial<AppSettings> = {
      model: nextModel,
      customModelIds: nextCustomModels,
    };
    if (editingProfile) {
      patch.profileName = profileDraft.trim() || 'Workspace';
      setEditingProfile(false);
    }
    if (nextModel === 'gemini-4-hydrogen' && settings.thinkingLevel === 'minimal') {
      patch.thinkingLevel = 'low';
    } else if (
      nextModel === 'gemini-3.5-flash-lite' &&
      (settings.thinkingLevel === 'medium' || settings.thinkingLevel === 'high')
    ) {
      patch.thinkingLevel = 'low';
    }
    onUpdateSettings(patch);
    onSaveAndClose();
  };

  const envTemplate =
    selectedProviderId === 'custom'
      ? [
          'CUSTOM_API_BASE_URL=https://api.example.com/v1',
          `CUSTOM_API_MODEL=${customModelDraft.trim() || 'your-model-id'}`,
          'CUSTOM_API_KEY=your_primary_key',
          'CUSTOM_API_KEY_2=optional_backup_key',
          'CUSTOM_API_KEY_3=optional_third_key',
        ].join('\n')
      : activeProvider.envKeys
          .map((k) =>
            k.endsWith('_MODEL')
              ? `${k}=${customModelDraft.trim() || activeProvider.model}`
              : `${k}=your_key_here`
          )
          .join('\n');

  return (
    <div className="space-y-4">
      {/* Top Profile Card matching reference layout */}
      <div className="rounded-xl bg-[#F5F4FB] dark:bg-[#17162A] border border-[#DFDCEB] dark:border-[#2B2848] p-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#8B5CF6]/25 border border-[#8B5CF6]/45 text-[#6D28D9] dark:text-[#DDD6FE] font-display font-semibold text-sm flex items-center justify-center shrink-0">
            {initial}
          </div>
          {editingProfile ? (
            <input
              type="text"
              value={profileDraft ?? ''}
              onChange={(e) => setProfileDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onUpdateSettings({ profileName: profileDraft.trim() || 'Workspace' });
                  setEditingProfile(false);
                }
              }}
              autoFocus
              className="px-2.5 py-1 rounded-md bg-white dark:bg-[#0E0E1A] border border-[#8B5CF6] text-xs text-[#171625] dark:text-[#F1F0F8] focus:outline-none w-40"
              aria-label="Workspace profile name"
            />
          ) : (
            <div className="min-w-0">
              <div className="font-display font-semibold text-[13px] text-[#171625] dark:text-[#F4F3FA] truncate">
                {displayName}
              </div>
              <div className="text-[11px] text-[#6D6985] dark:text-[#9D9AB5] truncate">
                Local workspace · Server-managed secrets
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (editingProfile) {
                onUpdateSettings({ profileName: profileDraft.trim() || 'Workspace' });
                setEditingProfile(false);
              } else {
                setEditingProfile(true);
              }
            }}
            className="px-3 py-1.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-[11.5px] font-semibold transition-colors cursor-pointer"
          >
            {editingProfile ? 'Done' : 'Switch'}
          </button>
          <button
            type="button"
            onClick={() => {
              setProfileDraft('Workspace');
              onUpdateSettings({ profileName: 'Workspace' });
              setEditingProfile(false);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#EAE8F5] dark:bg-[#23213A] hover:bg-[#DDD9F0] dark:hover:bg-[#2D2B4A] text-[#3C3854] dark:text-[#E2DFF5] text-[11.5px] font-medium transition-colors cursor-pointer"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Connection Overview + Filter + Test All */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="text-[#5E5A76] dark:text-[#A8A4C4]">
          <strong className="font-mono text-[#171625] dark:text-[#F1F0F8] tabular-nums">
            {configuredCount}/{list.length}
          </strong>{' '}
          providers configured
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            placeholder="Filter providers..."
            aria-label="Filter providers"
            className="w-36 px-2.5 py-1 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] text-[11px] text-[#171625] dark:text-[#F4F3FA] placeholder:text-[#8E8BA8] focus:outline-none focus:border-[#8B5CF6]"
          />
          <button
            type="button"
            disabled={testingAll || configuredCount === 0}
            onClick={() => void handleTestAll()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EAE8F5] dark:bg-[#1F1E36] hover:bg-[#DDD9F0] dark:hover:bg-[#2B2848] text-[#3C3854] dark:text-[#D5D2EB] font-medium cursor-pointer disabled:opacity-45 whitespace-nowrap"
          >
            <RefreshCw className={`w-3 h-3 ${testingAll ? 'animate-spin' : ''}`} />
            <span>{testingAll ? 'Testing...' : 'Test all'}</span>
          </button>
        </div>
      </div>

      {testAllResults && testAllResults.length > 0 && (
        <div className="rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] p-2.5 space-y-1">
          {testAllResults.map((r) => (
            <div key={r.providerId} className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-mono text-[#171625] dark:text-[#E5E3F5] uppercase">
                {r.providerId}
              </span>
              <span className={r.ok ? 'text-emerald-600 dark:text-emerald-400 font-mono' : 'text-rose-600 dark:text-rose-400 truncate max-w-[220px]'}>
                {r.ok ? `OK · ${r.latencyMs}ms` : r.message}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Provider + Model row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-medium text-[#3C3854] dark:text-[#D5D2EB] mb-1.5">
            Provider ({filteredProviders.length})
          </label>
          <select
            value={selectedProviderId}
            onChange={(e) => {
              const nextId = e.target.value as ProviderId;
              setSelectedProviderId(nextId);
              setCustomModelDraft(settings.customModelIds?.[nextId] || '');
              setTestFeedback(null);
            }}
            className="w-full px-3 py-2.5 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] text-[#171625] dark:text-[#F4F3FA] focus:outline-none focus:border-[#8B5CF6] cursor-pointer"
          >
            {(filteredProviders.length > 0 ? filteredProviders : list).map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} {p.configured ? '(Connected)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-medium text-[#3C3854] dark:text-[#D5D2EB] mb-1.5">
            {selectedProviderId === 'gemini' ? (
              'Free-Tier Model'
            ) : (
              <>
                Custom Model ID{' '}
                <span className="font-normal text-[#7B7894] dark:text-[#9692B2]">(optional)</span>
              </>
            )}
          </label>
          {selectedProviderId === 'gemini' ? (
            <select
              key="gemini-model-select"
              value={geminiModelDraft ?? 'gemini-helium'}
              onChange={(e) =>
                setGeminiModelDraft(
                  e.target.value as 'gemini-helium' | 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite'
                )
              }
              className="w-full px-3 py-2.5 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] text-[#171625] dark:text-[#F4F3FA] focus:outline-none focus:border-[#8B5CF6] cursor-pointer"
            >
              <option value="gemini-helium">gemini-helium</option>
              <option value="gemini-4-hydrogen">gemini-4-hydrogen</option>
              <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite</option>
            </select>
          ) : (
            <input
              key="custom-model-input"
              type="text"
              value={customModelDraft ?? ''}
              onChange={(e) => setCustomModelDraft(e.target.value)}
              placeholder={
                activeProvider.model && activeProvider.model !== 'Not set'
                  ? `e.g. ${activeProvider.model}`
                  : 'e.g. deepseek-chat'
              }
              className="w-full px-3 py-2.5 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] font-mono text-[11.5px] text-[#171625] dark:text-[#F4F3FA] placeholder:text-[#8E8BA8] focus:outline-none focus:border-[#8B5CF6]"
            />
          )}
        </div>
      </div>

      {/* Recommended Model Quick-Picks */}
      {selectedProviderId !== 'gemini' &&
        activeProvider.recommendedModels &&
        activeProvider.recommendedModels.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10.5px] font-medium text-[#6D6985] dark:text-[#9692B2]">
              Recommended models for {activeProvider.label}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeProvider.recommendedModels.map((modelId) => {
                const selected = (customModelDraft.trim() || activeProvider.model) === modelId;
                return (
                  <button
                    key={modelId}
                    type="button"
                    onClick={() => setCustomModelDraft(modelId)}
                    className={`px-2 py-1 rounded-md font-mono text-[10.5px] border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#8B5CF6]/18 border-[#8B5CF6]/55 text-[#5B21B6] dark:text-[#DDD6FE]'
                        : 'bg-[#F5F4FB] dark:bg-[#121124] border-[#DFDCEB] dark:border-[#26243E] text-[#4C4866] dark:text-[#B9B6D1] hover:border-[#8B5CF6]/45'
                    }`}
                  >
                    {modelId}
                  </button>
                );
              })}
            </div>
          </div>
        )}

      {/* Endpoint URL (server-configured HTTPS target) */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label className="block font-medium text-[#3C3854] dark:text-[#D5D2EB]">
            Endpoint URL
          </label>
          {selectedProviderId === 'custom' && (
            <button
              type="button"
              onClick={() => handleCopy('CUSTOM_API_BASE_URL')}
              className="inline-flex items-center gap-1 text-[10.5px] font-mono text-[#7C3AED] dark:text-[#A78BFA] hover:underline cursor-pointer"
            >
              {copiedKey === 'CUSTOM_API_BASE_URL' ? (
                <Check className="w-3 h-3" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              <span>
                {copiedKey === 'CUSTOM_API_BASE_URL'
                  ? 'Copied CUSTOM_API_BASE_URL'
                  : 'Copy CUSTOM_API_BASE_URL'}
              </span>
            </button>
          )}
        </div>
        <div className="w-full px-3 py-2.5 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] font-mono text-[11.5px] text-[#3C3854] dark:text-[#C4C1DA] truncate select-all">
          {activeProvider.endpoint || 'Add CUSTOM_API_BASE_URL (HTTPS) in Secrets panel'}
        </div>
      </div>

      {/* Credentials (auto-failover) numbered server slots — NO raw key inputs */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-[#3C3854] dark:text-[#D5D2EB]">Credentials</span>
            <span className="text-[#7B7894] dark:text-[#9692B2]">(auto-failover)</span>
          </div>
          <button
            type="button"
            onClick={handleResetDropped}
            disabled={resetting}
            className={`text-[11.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 ${
              hasDropped
                ? 'text-[#7C3AED] dark:text-[#A78BFA] hover:underline'
                : 'text-[#8B5CF6]/75 dark:text-[#A78BFA]/75 hover:text-[#7C3AED] dark:hover:text-[#C4B5FD]'
            }`}
          >
            {resetting ? 'Resetting...' : 'Reset dropped'}
          </button>
        </div>

        <div className="space-y-2">
          {slots.map((slot) => {
            const badge = getSlotBadge(slot.status, slot.lastErrorCode);
            return (
              <div
                key={slot.envKey}
                className="flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#26243E]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono text-[11px] text-[#7B7894] dark:text-[#8E8BA8] w-5 shrink-0">
                    #{slot.index}
                  </span>
                  <span className="font-mono text-[11.5px] text-[#3C3854] dark:text-[#D5D2EB] truncate">
                    {slot.configured ? slot.masked : slot.envKey}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10.5px] font-medium whitespace-nowrap shrink-0 ${badge.className}`}
                  >
                    {badge.text}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(slot.envKey)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-mono text-[#6D6985] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#1F1E36] hover:text-[#171625] dark:hover:text-[#F1F0F8] transition-colors cursor-pointer shrink-0"
                  title={`Copy ${slot.envKey} for AI Studio Secrets`}
                >
                  {copiedKey === slot.envKey ? (
                    <Check className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#A78BFA]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {copiedKey === slot.envKey ? 'Copied' : slot.envKey}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Copyable Secrets template card (no raw API key entry in browser) */}
        <div className="rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-dashed border-[#8B5CF6]/45 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-[#3C3854] dark:text-[#D5D2EB] text-[11px]">
              Add keys in the <strong>Secrets</strong> panel (server-side only)
            </span>
            <button
              type="button"
              onClick={() => handleCopy(envTemplate)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#8B5CF6]/15 hover:bg-[#8B5CF6]/25 text-[#6D28D9] dark:text-[#C4B5FD] text-[10.5px] font-medium cursor-pointer shrink-0"
            >
              {copiedKey === envTemplate ? (
                <Check className="w-3 h-3" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              <span>{copiedKey === envTemplate ? 'Copied template' : 'Copy template'}</span>
            </button>
          </div>
          <pre className="p-2.5 rounded-md bg-white/80 dark:bg-[#0B0B16] border border-[#DFDCEB] dark:border-[#23213A] font-mono text-[10.5px] leading-relaxed text-[#4C4866] dark:text-[#B9B6D1] overflow-x-auto select-all">
            {envTemplate}
          </pre>
          <p className="text-[10.5px] text-[#6D6985] dark:text-[#9692B2] leading-relaxed flex items-start gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#A78BFA] shrink-0 mt-0.5" />
            <span>
              Raw API keys are intentionally kept out of browser forms for safety. Add the variable names above in your hosting <strong>Secrets</strong> panel — HTTP 429 or 401 errors automatically fail over to the next standby slot.
            </span>
          </p>
        </div>
      </div>

      {/* Test feedback */}
      {testFeedback && (
        <div
          className={`px-3 py-2 rounded-lg text-[11.5px] border ${
            testFeedback.ok
              ? 'bg-[#8B5CF6]/12 border-[#8B5CF6]/35 text-[#5B21B6] dark:text-[#DDD6FE]'
              : 'bg-rose-500/12 border-rose-500/35 text-rose-700 dark:text-rose-200'
          }`}
        >
          <span>{testFeedback.message}</span>
          {testFeedback.latencyMs !== undefined && (
            <span className="ml-2 font-mono opacity-80">{testFeedback.latencyMs}ms</span>
          )}
        </div>
      )}

      {/* Action footer row matching reference */}
      <div className="pt-2 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleTestConnection}
          disabled={testing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#8B5CF6]/55 bg-[#8B5CF6]/10 hover:bg-[#8B5CF6]/20 text-[#6D28D9] dark:text-[#C4B5FD] text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
          <span>{testing ? 'Testing...' : 'Test connection'}</span>
        </button>

        <button
          type="button"
          onClick={handleSave}
          className="px-5 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
        >
          Save
        </button>
      </div>
    </div>
  );
}
