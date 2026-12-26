import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  CodeThemeMode,
  ExtensionItem,
  ModelId,
  ProviderStatus,
  SkillItem,
  ThinkingLevel,
} from '../types';
import { ProviderConsoleTab } from './ProviderConsoleTab';
import { SkillsManager } from './SkillsManager';

interface SecurityStatusPayload {
  serverKeyConfigured: boolean;
  originGuard: boolean;
  secretRedaction: boolean;
  securityHeaders: boolean;
  schemaValidation: boolean;
  rateLimits: {
    chatPerMinute: number;
    codePerMinute: number;
    mediaPerMinute?: number;
  };
  maxBodySize: string;
  maxMessageChars: number;
  requestTimeoutSeconds: number;
  allowedModels: string[];
  providers?: ProviderStatus[];
}

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: SettingsTab;
  settings: AppSettings;
  skills: SkillItem[];
  plugins: ExtensionItem[];
  providers: ProviderStatus[];
  onProvidersRefresh: (providers: ProviderStatus[]) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onToggleSkill: (id: string) => void;
  onAddSkill: (skill: Omit<SkillItem, 'id' | 'enabled'>) => void;
  onDeleteSkill: (id: string) => void;
  onSaveSkillAsMd: (skill: SkillItem) => void;
  onTogglePlugin: (id: string) => void;
  onAddPlugin: (plugin: Omit<ExtensionItem, 'id' | 'enabled'>) => void;
  onDeletePlugin: (id: string) => void;
  onExportProject: () => void;
  onImportProject: (files: Record<string, string>) => void;
  onResetAllData: () => void;
}

export type SettingsTab = 'general' | 'security' | 'extensions' | 'data';

export function SettingsModal({
  open,
  onClose,
  initialTab = 'general',
  settings,
  skills,
  plugins,
  providers,
  onProvidersRefresh,
  onUpdateSettings,
  onToggleSkill,
  onAddSkill,
  onDeleteSkill,
  onSaveSkillAsMd,
  onTogglePlugin,
  onAddPlugin,
  onDeletePlugin,
  onExportProject,
  onImportProject,
  onResetAllData,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [confirmReset, setConfirmReset] = useState(false);
  const [secStatus, setSecStatus] = useState<SecurityStatusPayload | null>(null);
  const [secLoading, setSecLoading] = useState(false);
  const [secError, setSecError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  const fetchSecurityStatus = async () => {
    setSecLoading(true);
    setSecError(null);
    try {
      const res = await fetch('/api/security/status');
      if (!res.ok) {
        throw new Error(`Status check failed (${res.status})`);
      }
      const data = (await res.json()) as SecurityStatusPayload;
      setSecStatus(data);
      if (Array.isArray(data.providers)) {
        onProvidersRefresh(data.providers);
      }
    } catch (err) {
      setSecError(
        err instanceof Error ? err.message : 'Unable to reach security status endpoint.'
      );
    } finally {
      setSecLoading(false);
    }
  };

  useEffect(() => {
    if (open && tab === 'security' && !secStatus && !secLoading) {
      void fetchSecurityStatus();
    }
  }, [open, tab]);

  if (!open) return null;

  const activeProviders = secStatus?.providers ?? providers;
  const externalProviders = activeProviders.filter((p) => p.id !== 'gemini');

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05060F]/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[86vh] flex flex-col rounded-xl bg-white dark:bg-[#0E0E1A]/95 border border-[#DFDCEB] dark:border-[#2B2848] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#DFDCEB] dark:border-[#1F1E36] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            {tab === 'security' ? (
              <ShieldCheck className="w-4 h-4 text-[#7C3AED] dark:text-[#A78BFA]" />
            ) : (
              <Settings className="w-4 h-4 text-[#7C3AED] dark:text-[#A78BFA]" />
            )}
            <h2 className="font-display font-semibold text-sm text-[#171625] dark:text-[#F1F0F8]">
              Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#6D6985] hover:bg-[#EAE8F5] dark:hover:bg-[#1D1B33] cursor-pointer"
            aria-label="Close Settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 py-2 border-b border-[#DFDCEB] dark:border-[#1F1E36] flex items-center gap-1 overflow-x-auto shrink-0 bg-[#F5F4FB] dark:bg-[#0B0B14]">
          {(
            [
              { id: 'general', label: 'General' },
              { id: 'security', label: 'Providers & Security' },
              { id: 'extensions', label: 'Skills & Plugins' },
              { id: 'data', label: 'Data' },
            ] as Array<{ id: SettingsTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-[#55526B] dark:text-[#9D9AB5] hover:bg-[#E3E0F2] dark:hover:bg-[#1A192E]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {tab === 'general' && (
            <>
              <div className="space-y-3">
                <div>
                  <label className="block font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
                    Display name
                  </label>
                  <input
                    type="text"
                    value={settings.profileName ?? ''}
                    onChange={(e) => onUpdateSettings({ profileName: e.target.value })}
                    className="w-full px-3 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] text-[#171625] dark:text-[#F1F0F8] focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
                      Model
                    </label>
                    <select
                      value={settings.model ?? 'gemini-helium'}
                      onChange={(e) => {
                        const nextModel = e.target.value as ModelId;
                        const patch: Partial<AppSettings> = { model: nextModel };
                        if (nextModel === 'gemini-4-hydrogen' && settings.thinkingLevel === 'minimal') {
                          patch.thinkingLevel = 'low';
                        } else if (
                          nextModel === 'gemini-3.5-flash-lite' &&
                          (settings.thinkingLevel === 'medium' || settings.thinkingLevel === 'high')
                        ) {
                          patch.thinkingLevel = 'low';
                        }
                        onUpdateSettings(patch);
                      }}
                      className="w-full px-3 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] text-[#171625] dark:text-[#F1F0F8] focus:outline-none focus:border-[#8B5CF6]"
                    >
                      <option value="gemini-helium">Gemini Helium</option>
                      <option value="gemini-4-hydrogen">Gemini 4 Hydrogen</option>
                      <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash Lite</option>
                      {externalProviders
                        .filter((p) => p.configured)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label} · {p.model}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
                      Reasoning depth
                    </label>
                    <select
                      value={settings.thinkingLevel ?? 'medium'}
                      onChange={(e) =>
                        onUpdateSettings({ thinkingLevel: e.target.value as ThinkingLevel })
                      }
                      className="w-full px-3 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] text-[#171625] dark:text-[#F1F0F8] focus:outline-none focus:border-[#8B5CF6]"
                    >
                      {settings.model !== 'gemini-4-hydrogen' && (
                        <option value="minimal">Fast (minimal)</option>
                      )}
                      <option value="low">Low</option>
                      {settings.model !== 'gemini-3.5-flash-lite' && (
                        <>
                          <option value="medium">Balanced (medium)</option>
                          <option value="high">Deep (high)</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
                      Voice dictation language
                    </label>
                    <select
                      value={settings.voiceLang ?? 'en-US'}
                      onChange={(e) => onUpdateSettings({ voiceLang: e.target.value })}
                      className="w-full px-3 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] text-[#171625] dark:text-[#F1F0F8] focus:outline-none focus:border-[#8B5CF6]"
                    >
                      <option value="en-US">English (US)</option>
                      <option value="en-GB">English (UK)</option>
                      <option value="es-ES">Spanish</option>
                      <option value="fr-FR">French</option>
                      <option value="de-DE">German</option>
                      <option value="ja-JP">Japanese</option>
                      <option value="pt-BR">Portuguese (Brazil)</option>
                      <option value="hi-IN">Hindi</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
                      Code editor font size
                    </label>
                    <select
                      value={settings.editorFontSize ?? 13}
                      onChange={(e) =>
                        onUpdateSettings({
                          editorFontSize: Number(e.target.value) as 12 | 13 | 14,
                        })
                      }
                      className="w-full px-3 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] text-[#171625] dark:text-[#F1F0F8] focus:outline-none focus:border-[#8B5CF6]"
                    >
                      <option value={12}>Compact (12px)</option>
                      <option value={13}>Default (13px)</option>
                      <option value={14}>Comfortable (14px)</option>
                    </select>
                  </div>
                </div>

                <div className="pt-1">
                  <label className="block font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1">
                    Code mode background theme
                  </label>
                  <select
                    value={settings.codeTheme ?? 'carbon'}
                    onChange={(e) =>
                      onUpdateSettings({
                        codeTheme: e.target.value as CodeThemeMode,
                      })
                    }
                    className="w-full px-3 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] text-[#171625] dark:text-[#F1F0F8] focus:outline-none focus:border-[#8B5CF6]"
                  >
                    <option value="carbon">Carbon Slate Grid (default)</option>
                    <option value="blueprint">Midnight Blueprint</option>
                    <option value="forest">Forest Terminal</option>
                    <option value="aurora">Match Chat Aurora</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-[#DFDCEB] dark:border-[#1F1E36] space-y-3">
                {[
                  {
                    label: 'Web search grounding',
                    desc: 'Let Qholax Neo cite live web sources when answering factual questions with Gemini.',
                    checked: settings.enableSearch,
                    onChange: (v: boolean) => onUpdateSettings({ enableSearch: v }),
                  },
                  {
                    label: 'Auto-switch to Code mode',
                    desc: 'Jump to Code mode when you ask to build apps, edit files, or run tests.',
                    checked: settings.autoSwitchCode,
                    onChange: (v: boolean) => onUpdateSettings({ autoSwitchCode: v }),
                  },
                  {
                    label: 'Auto-speak replies',
                    desc: 'Automatically read assistant responses aloud using browser speech.',
                    checked: settings.autoSpeak,
                    onChange: (v: boolean) => onUpdateSettings({ autoSpeak: v }),
                  },
                  {
                    label: 'Winter twilight backdrop',
                    desc: 'Show the aurora sky, snowy pine horizon, and gently falling snow behind the workspace.',
                    checked: settings.ambientSnow,
                    onChange: (v: boolean) => onUpdateSettings({ ambientSnow: v }),
                  },
                  {
                    label: 'Festive lights mode',
                    desc: 'Add warm twinkling fairy lights, pine glows, and a festive aurora rim on the prompt bar.',
                    checked: settings.festiveMode ?? true,
                    onChange: (v: boolean) => onUpdateSettings({ festiveMode: v }),
                  },
                  {
                    label: 'Editor word wrap',
                    desc: 'Wrap long lines in the Code pane instead of scrolling horizontally (off keeps line numbers aligned 1:1).',
                    checked: settings.editorWordWrap ?? false,
                    onChange: (v: boolean) => onUpdateSettings({ editorWordWrap: v }),
                  },
                ].map((item) => (
                  <label
                    key={item.label}
                    className="flex items-start justify-between gap-4 cursor-pointer"
                  >
                    <div>
                      <div className="font-medium text-[#171625] dark:text-[#F1F0F8]">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-[#6D6985] mt-0.5">{item.desc}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(item.checked)}
                      onChange={(e) => item.onChange(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#8B5CF6] rounded shrink-0"
                    />
                  </label>
                ))}
              </div>
            </>
          )}

          {tab === 'security' && (
            <div className="space-y-5">
              <ProviderConsoleTab
                settings={settings}
                providers={activeProviders}
                onProvidersRefresh={onProvidersRefresh}
                onUpdateSettings={onUpdateSettings}
                onSaveAndClose={onClose}
              />

              {/* Server Safeguards */}
              <div className="pt-4 border-t border-[#DFDCEB] dark:border-[#1F1E36] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-medium text-[#171625] dark:text-[#F1F0F8]">
                    API &amp; Workspace Protections
                  </div>
                  <button
                    type="button"
                    onClick={() => void fetchSecurityStatus()}
                    disabled={secLoading}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EAE8F5] dark:bg-[#19182E] hover:bg-[#DDD9F0] dark:hover:bg-[#242240] text-[#3C3854] dark:text-[#C9C6E0] text-[11px] font-medium cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${secLoading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                {secError && (
                  <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 text-[11.5px]">
                    {secError}
                  </div>
                )}

                {secLoading && !secStatus && (
                  <div className="p-4 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] text-[#6D6985]">
                    Checking active server safeguards...
                  </div>
                )}

                {secStatus && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {[
                        {
                          label: 'Server API key',
                          value: secStatus.serverKeyConfigured ? 'Configured' : 'Not set',
                          ok: secStatus.serverKeyConfigured,
                        },
                        {
                          label: 'Same-origin guard',
                          value: secStatus.originGuard ? 'Active' : 'Disabled',
                          ok: secStatus.originGuard,
                        },
                        {
                          label: 'Secret redaction',
                          value: secStatus.secretRedaction ? 'Active' : 'Disabled',
                          ok: secStatus.secretRedaction,
                        },
                        {
                          label: 'Security headers',
                          value: secStatus.securityHeaders ? 'Active' : 'Disabled',
                          ok: secStatus.securityHeaders,
                        },
                        {
                          label: 'Schema validation',
                          value: secStatus.schemaValidation ? 'Active' : 'Disabled',
                          ok: secStatus.schemaValidation,
                        },
                        {
                          label: 'Secret-paste guard',
                          value: 'Active',
                          ok: true,
                        },
                      ].map((row) => (
                        <div
                          key={row.label}
                          className="p-3 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] flex items-center justify-between gap-2"
                        >
                          <span className="text-[#3C3854] dark:text-[#C9C6E0]">{row.label}</span>
                          <span
                            className={`inline-flex items-center gap-1 font-mono text-[11px] font-medium shrink-0 ${
                              row.ok
                                ? 'text-[#7C3AED] dark:text-[#A78BFA]'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {row.value}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="p-3.5 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] space-y-2">
                      <div className="font-medium text-[#171625] dark:text-[#F1F0F8]">
                        Request limits &amp; quotas
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                        <div>
                          <div className="text-[10.5px] text-[#6D6985]">Chat limit</div>
                          <div className="font-mono text-[13px] font-semibold text-[#171625] dark:text-[#F1F0F8] tabular-nums">
                            {secStatus.rateLimits.chatPerMinute}/min
                          </div>
                        </div>
                        <div>
                          <div className="text-[10.5px] text-[#6D6985]">Code steps</div>
                          <div className="font-mono text-[13px] font-semibold text-[#171625] dark:text-[#F1F0F8] tabular-nums">
                            {secStatus.rateLimits.codePerMinute}/min
                          </div>
                        </div>
                        <div>
                          <div className="text-[10.5px] text-[#6D6985]">Max payload</div>
                          <div className="font-mono text-[13px] font-semibold text-[#171625] dark:text-[#F1F0F8] tabular-nums">
                            {secStatus.maxBodySize}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10.5px] text-[#6D6985]">Timeout</div>
                          <div className="font-mono text-[13px] font-semibold text-[#171625] dark:text-[#F1F0F8] tabular-nums">
                            {secStatus.requestTimeoutSeconds}s
                          </div>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-[#DFDCEB] dark:border-[#1F1E36] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6D6985]">
                        <span>Max message length: {secStatus.maxMessageChars.toLocaleString()} chars</span>
                        <span>Allowed models: {secStatus.allowedModels.join(', ')}</span>
                      </div>
                    </div>
                  </>
                )}

                <div className="p-3 rounded-lg bg-[#8B5CF6]/10 border border-[#8B5CF6]/25 text-[11px] text-[#3C3854] dark:text-[#C9C6E0] leading-relaxed">
                  Custom endpoints must use HTTPS and cannot target local or private network addresses. Workspace tools sanitize file paths, and pasted API keys are flagged before sending.
                </div>
              </div>
            </div>
          )}

          {tab === 'extensions' && (
            <SkillsManager
              skills={skills}
              plugins={plugins}
              customBehavior={settings.customBehavior}
              onToggleSkill={onToggleSkill}
              onAddSkill={onAddSkill}
              onDeleteSkill={onDeleteSkill}
              onSaveSkillAsMd={onSaveSkillAsMd}
              onTogglePlugin={onTogglePlugin}
              onAddPlugin={onAddPlugin}
              onDeletePlugin={onDeletePlugin}
              onCustomBehaviorChange={(val) => onUpdateSettings({ customBehavior: val })}
            />
          )}

          {tab === 'data' && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] space-y-2.5">
                <div className="font-medium text-[#171625] dark:text-[#F1F0F8]">
                  Export workspace files
                </div>
                <p className="text-[11px] text-[#6D6985]">
                  Download every file in your current Code workspace as a single JSON backup, or restore files from a previous backup.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onExportProject}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-medium cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download backup</span>
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#EAE8F5] dark:bg-[#19182E] hover:bg-[#DDD9F0] dark:hover:bg-[#242240] text-[#3C3854] dark:text-[#C9C6E0] font-medium cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import backup (.json)</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          try {
                            const parsed = JSON.parse(String(reader.result || '')) as unknown;
                            if (
                              parsed &&
                              typeof parsed === 'object' &&
                              !Array.isArray(parsed)
                            ) {
                              const cleaned: Record<string, string> = {};
                              for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
                                if (typeof v === 'string') cleaned[k] = v;
                              }
                              if (Object.keys(cleaned).length > 0) {
                                onImportProject(cleaned);
                              }
                            }
                          } catch {
                            // Ignored invalid backup
                          }
                        };
                        reader.readAsText(file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-rose-500/5 border border-rose-500/20 space-y-2.5">
                <div className="font-medium text-rose-700 dark:text-rose-300">
                  Reset local workspace
                </div>
                <p className="text-[11px] text-[#6D6985]">
                  Clears saved conversations, Pod tasks, and custom workspace files in this browser.
                </p>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-rose-600/10 hover:bg-rose-600/20 text-rose-600 dark:text-rose-400 font-medium cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset all data</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetAllData();
                        setConfirmReset(false);
                        onClose();
                      }}
                      className="px-3 py-2 rounded-md bg-rose-600 hover:bg-rose-500 text-white font-medium cursor-pointer"
                    >
                      Confirm reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-3 py-2 rounded-md bg-[#EAE8F5] dark:bg-[#1E1C35] text-[#3C3854] dark:text-[#C9C6E0] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer (hidden on Providers tab because it renders its own Test + Save footer) */}
        {tab !== 'security' && (
          <div className="px-5 py-3 border-t border-[#DFDCEB] dark:border-[#1F1E36] flex items-center justify-end shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium cursor-pointer"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
