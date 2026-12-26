import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type RefObject,
} from 'react';
import {
  Check,
  FileUp,
  ImagePlus,
  LayoutGrid,
  Mic,
  Play,
  Plus,
  ShieldAlert,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import type { AppSettings, ChatImageAttachment, ProviderStatus, ViewMode } from '../types';

export interface SecretWarningState {
  label: string;
  redacted: string;
  forceMode?: ViewMode;
}

interface SlashCommandItem {
  cmd: string;
  label: string;
  hint: string;
}

const SLASH_COMMANDS: SlashCommandItem[] = [
  { cmd: '/muse', label: 'Muse Agent', hint: 'Multi-step mission with approval gates' },
  { cmd: '/code', label: 'Code Mode', hint: 'Switch to editor & live preview' },
  { cmd: '/chat', label: 'Chat Mode', hint: 'Switch to clean conversation' },
  { cmd: '/files', label: 'Toggle Preview', hint: 'Open or close the Code/Preview pane' },
  { cmd: '/clear', label: 'Clear Thread', hint: 'Remove messages from the active thread' },
  { cmd: '/help', label: 'Show Commands', hint: 'Display quick command tips' },
  { cmd: '/festive', label: 'Festive Mode', hint: 'Toggle fairy lights & warm glow' },
  { cmd: '/studio', label: 'Developer Studio', hint: 'Open tools, TTS & transcription' },
  { cmd: '/pod', label: 'Pod Drawer', hint: 'Open tasks & quick rules' },
  { cmd: '/new', label: 'New Thread', hint: 'Start a fresh conversation' },
  { cmd: '/security', label: 'Providers & Security', hint: 'Manage models & failover slots' },
  { cmd: '/settings', label: 'Settings', hint: 'Preferences, skills & plugins' },
  { cmd: '/theme', label: 'Toggle Theme', hint: 'Switch dark / light mode' },
  { cmd: '/export', label: 'Export Thread', hint: 'Download conversation as Markdown' },
];

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

const MODEL_SHORT_LABELS: Record<string, string> = {
  'gemini-helium': 'Gemini Helium',
  'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
  'gemini-3.5-flash-lite': 'Flash Lite',
};

interface ComposerProps {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  viewMode: ViewMode;
  prompt: string;
  attachments: ChatImageAttachment[];
  settings: AppSettings;
  externalProviders: ProviderStatus[];
  isGenerating: boolean;
  activePhase?: string;
  voiceEnabled: boolean;
  isListening: boolean;
  secretWarning: SecretWarningState | null;
  onPromptChange: (value: string) => void;
  onAddImages: (images: ChatImageAttachment[]) => void;
  onRemoveImage: (id: string) => void;
  onSend: (overrideText?: string, forceMode?: ViewMode, skipSecretCheck?: boolean) => void;
  onStop: () => void;
  onUploadClick: () => void;
  onOpenMuse: (initialGoal?: string) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onToggleVoice: () => void;
  onDismissSecretWarning: () => void;
  onNotify: (msg: string) => void;
}

function FrostCrackOverlay() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[22px]" aria-hidden="true">
      {/* Subtle crystalline facet planes */}
      <svg
        className="w-full h-full opacity-90 dark:opacity-95"
        viewBox="0 0 820 140"
        preserveAspectRatio="none"
        fill="none"
      >
        <defs>
          <linearGradient id="iceFacetLeft" x1="0" y1="0" x2="260" y2="140" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="rgba(224,242,254,0.22)" />
            <stop offset="100%" stopColor="rgba(186,230,253,0)" />
          </linearGradient>
          <linearGradient id="iceFacetRight" x1="820" y1="0" x2="540" y2="140" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="rgba(186,230,253,0.2)" />
            <stop offset="100%" stopColor="rgba(56,189,248,0)" />
          </linearGradient>
          <linearGradient id="iceSheen" x1="0" y1="0" x2="820" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="rgba(255,255,255,0.06)" />
            <stop offset="32%" stopColor="rgba(224,242,254,0.18)" />
            <stop offset="56%" stopColor="rgba(255,255,255,0.02)" />
            <stop offset="82%" stopColor="rgba(186,230,253,0.16)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.04)" />
          </linearGradient>
        </defs>

        {/* Soft polygonal frost facets */}
        <polygon points="0,0 190,0 112,78 0,56" fill="url(#iceFacetLeft)" />
        <polygon points="820,0 640,0 718,86 820,62" fill="url(#iceFacetRight)" />
        <rect x="0" y="0" width="820" height="2" fill="url(#iceSheen)" />

        {/* Primary hairline glacial fracture lines */}
        <g className="stroke-sky-800/32 dark:stroke-sky-100/48" strokeWidth="0.85" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 38 140 L 66 102 L 112 78 L 154 44 L 188 0" />
          <path d="M 66 102 L 24 88 L 0 92" />
          <path d="M 112 78 L 148 92 L 194 114 L 222 140" />
          <path d="M 154 44 L 210 56 L 268 38" />
          <path d="M 302 140 L 328 112 L 382 88 L 418 52 L 434 0" />
          <path d="M 382 88 L 436 96 L 492 118 L 538 140" />
          <path d="M 556 0 L 584 42 L 642 68 L 718 86 L 774 118 L 806 140" />
          <path d="M 642 68 L 696 36 L 752 18 L 820 8" />
          <path d="M 718 86 L 732 124 L 740 140" />
          <path d="M 584 42 L 542 64 L 498 62" />
        </g>

        {/* Secondary fine frost hairlines */}
        <g className="stroke-sky-900/18 dark:stroke-white/28" strokeWidth="0.55" strokeLinecap="round">
          <path d="M 112 78 L 86 38 L 62 0" />
          <path d="M 210 56 L 236 82 L 264 96" />
          <path d="M 328 112 L 296 98" />
          <path d="M 418 52 L 468 38 L 512 44" />
          <path d="M 696 36 L 704 0" />
          <path d="M 774 118 L 820 112" />
          <path d="M 148 92 L 136 140" />
          <path d="M 642 68 L 626 106 L 604 140" />
        </g>

        {/* Subtle fracture stress nodes */}
        <g fill="rgba(240,249,255,0.7)">
          <circle cx="112" cy="78" r="1.4" />
          <circle cx="382" cy="88" r="1.2" />
          <circle cx="642" cy="68" r="1.5" />
          <circle cx="718" cy="86" r="1.2" />
          <circle cx="154" cy="44" r="1.1" />
          <circle cx="584" cy="42" r="1.1" />
        </g>
      </svg>

      {/* Corner frost mist & ambient sparkles */}
      <span
        className="ice-sparkle absolute top-3 left-14 w-1 h-1 rounded-full bg-white/80 shadow-[0_0_8px_rgba(224,242,254,0.9)]"
        style={{ animationDelay: '0s' }}
      />
      <span
        className="ice-sparkle absolute top-5 right-24 w-1 h-1 rounded-full bg-sky-100/80 shadow-[0_0_8px_rgba(186,230,253,0.9)]"
        style={{ animationDelay: '1.6s' }}
      />
      <span
        className="ice-sparkle absolute bottom-4 left-[44%] w-0.5 h-0.5 rounded-full bg-white/75 shadow-[0_0_6px_rgba(224,242,254,0.9)]"
        style={{ animationDelay: '2.9s' }}
      />

      {/* Crisp readability scrim */}
      <div className="absolute inset-0 bg-gradient-to-b from-white/25 via-transparent to-sky-950/15 dark:from-[#08192B]/28 dark:via-[#08192B]/14 dark:to-[#05111E]/46" />
    </div>
  );
}

export function Composer({
  textareaRef,
  viewMode,
  prompt,
  attachments,
  settings,
  externalProviders,
  isGenerating,
  activePhase,
  voiceEnabled,
  isListening,
  secretWarning,
  onPromptChange,
  onAddImages,
  onRemoveImage,
  onSend,
  onStop,
  onUploadClick,
  onOpenMuse,
  onUpdateSettings,
  onToggleVoice,
  onDismissSecretWarning,
  onNotify,
}: ComposerProps) {
  const [slashIdx, setSlashIdx] = useState(0);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const isMac = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
  }, []);

  const isExternalModelSelected =
    settings.model !== 'gemini-helium' &&
    settings.model !== 'gemini-4-hydrogen' &&
    settings.model !== 'gemini-3.5-flash-lite';

  const activeModelLabel = useMemo(() => {
    if (!isExternalModelSelected) {
      return MODEL_SHORT_LABELS[settings.model] || 'Gemini Helium';
    }
    const ext = externalProviders.find((p) => p.id === settings.model);
    return ext ? ext.label : String(settings.model);
  }, [externalProviders, isExternalModelSelected, settings.model]);

  const matchingSlash = useMemo(() => {
    if (!prompt.startsWith('/') || prompt.includes(' ') || prompt.includes('\n')) return [];
    const q = prompt.toLowerCase();
    return SLASH_COMMANDS.filter((item) => item.cmd.startsWith(q)).slice(0, 7);
  }, [prompt]);

  const showSlashMenu = matchingSlash.length > 0;
  const activeSlash = Math.min(slashIdx, Math.max(0, matchingSlash.length - 1));

  useEffect(() => {
    if (!toolsOpen && !attachOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setToolsOpen(false);
        setAttachOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setToolsOpen(false);
        setAttachOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [toolsOpen, attachOpen]);

  const applySlashCommand = (cmd: string) => {
    setSlashIdx(0);
    onSend(cmd);
  };

  const readImageFiles = async (files: FileList | File[]) => {
    const remaining = Math.max(0, 4 - attachments.length);
    if (remaining === 0) {
      onNotify('Maximum 4 images per message.');
      return;
    }
    const chosen = Array.from(files).filter((f) => ALLOWED_IMAGE_TYPES.has(f.type)).slice(0, remaining);
    if (chosen.length === 0) {
      onNotify('Attach PNG, JPG, WebP, or GIF images.');
      return;
    }
    const loaded: ChatImageAttachment[] = [];
    for (const file of chosen) {
      if (file.size > 4 * 1024 * 1024) {
        onNotify(`${file.name} exceeds 4 MB limit.`);
        continue;
      }
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.readAsDataURL(file);
      });
      const base64 = dataUrl.split(',')[1] || '';
      if (base64) {
        loaded.push({
          id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: file.name || 'pasted-image.png',
          mimeType: file.type,
          data: base64,
        });
      }
    }
    if (loaded.length > 0) onAddImages(loaded);
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imgFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'file' && ALLOWED_IMAGE_TYPES.has(item.type)) {
        const file = item.getAsFile();
        if (file) imgFiles.push(file);
      }
    }
    if (imgFiles.length > 0) {
      e.preventDefault();
      void readImageFiles(imgFiles);
    }
  };

  const canSend = prompt.trim().length > 0 || attachments.length > 0;
  const searchChipActive = Boolean(settings.enableSearch && !isExternalModelSelected);

  return (
    <footer className="px-3 sm:px-6 pb-3 pt-2 shrink-0 bg-gradient-to-t from-[#F5F4FB]/88 via-[#F5F4FB]/45 to-transparent dark:from-[#070910]/88 dark:via-[#070910]/45 dark:to-transparent">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void readImageFiles(e.target.files);
          }
          e.target.value = '';
        }}
      />

      <div ref={containerRef} className="max-w-3xl mx-auto space-y-2 relative">
        {secretWarning && (
          <div className="rounded-xl bg-amber-500/15 backdrop-blur-md border border-amber-500/40 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-start sm:items-center gap-2 text-amber-900 dark:text-amber-200 min-w-0">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span className="leading-snug">
                Possible <strong>{secretWarning.label}</strong> detected — add keys in Settings &gt; Providers &amp; Security instead of pasting them here.
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onSend(secretWarning.redacted, secretWarning.forceMode, true)}
                className="px-2.5 py-1 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-medium cursor-pointer whitespace-nowrap"
              >
                Redact &amp; send
              </button>
              <button
                type="button"
                onClick={onDismissSecretWarning}
                className="px-2.5 py-1 rounded-md bg-black/5 dark:bg-white/10 text-[#3C3854] dark:text-[#C9C6E0] hover:opacity-80 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {isGenerating && (
          <div className="rounded-xl bg-white/85 dark:bg-[#0D1E30]/90 backdrop-blur-md border border-sky-300/40 dark:border-sky-300/20 px-3.5 py-1.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0 text-[11.5px]">
              <Play className="w-3 h-3 text-sky-500 dark:text-sky-300 shrink-0" />
              <span className="font-medium text-[#0E2338] dark:text-[#F0F7FF]">
                {viewMode === 'code' ? 'Code' : 'Chat'}
              </span>
              <span className="text-[#426380] dark:text-[#A9C7E0] truncate">
                {activePhase || 'Working...'}
              </span>
            </div>
            <button
              type="button"
              onClick={onStop}
              className="w-6 h-6 rounded-md bg-sky-600 hover:bg-sky-500 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              aria-label="Stop generating"
              title="Stop"
            >
              <Square className="w-2.5 h-2.5 fill-current" />
            </button>
          </div>
        )}

        {showSlashMenu && (
          <div className="absolute bottom-full left-0 right-0 mb-2 rounded-2xl bg-white/95 dark:bg-[#0D1D2F]/96 backdrop-blur-xl border border-sky-300/40 dark:border-sky-200/20 shadow-2xl overflow-hidden z-30">
            <div className="px-3.5 py-1.5 border-b border-sky-200/60 dark:border-sky-200/15 text-[10px] font-mono uppercase tracking-wider text-sky-700/80 dark:text-sky-200/70">
              Quick commands
            </div>
            <div className="p-1 space-y-0.5 max-h-60 overflow-y-auto">
              {matchingSlash.map((item, idx) => (
                <button
                  key={item.cmd}
                  type="button"
                  onMouseEnter={() => setSlashIdx(idx)}
                  onClick={() => applySlashCommand(item.cmd)}
                  className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                    idx === activeSlash
                      ? 'bg-sky-500/18 text-sky-950 dark:text-sky-50'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-sky-500/10'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-semibold text-sky-700 dark:text-sky-300 shrink-0">
                      {item.cmd}
                    </span>
                    <span className="font-medium truncate">{item.label}</span>
                  </div>
                  <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-slate-300/75 truncate">
                    {item.hint}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quick attach (+) popover */}
        {attachOpen && (
          <div
            role="menu"
            aria-label="Add attachment or action"
            className="absolute bottom-full left-0 mb-2 w-56 rounded-2xl bg-white/95 dark:bg-[#0D1E31]/95 backdrop-blur-xl border border-sky-300/45 dark:border-sky-200/20 shadow-2xl p-1.5 z-40"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAttachOpen(false);
                onUploadClick();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-medium text-[#0E2338] dark:text-[#EAF4FC] hover:bg-sky-500/12 transition-colors cursor-pointer"
            >
              <FileUp className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0" />
              <span>Upload file to workspace</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAttachOpen(false);
                imageInputRef.current?.click();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-medium text-[#0E2338] dark:text-[#EAF4FC] hover:bg-sky-500/12 transition-colors cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0" />
              <span>Attach image</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAttachOpen(false);
                onOpenMuse(prompt.trim() || undefined);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-medium text-[#0E2338] dark:text-[#EAF4FC] hover:bg-sky-500/12 transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0" />
              <span>Run in Muse Agent</span>
            </button>
          </div>
        )}

        {/* Tools popover */}
        {toolsOpen && (
          <div
            role="dialog"
            aria-label="Prompt tools and model settings"
            className="absolute bottom-full left-0 sm:left-10 mb-2 w-[calc(100vw-24px)] max-w-xs rounded-2xl bg-white/96 dark:bg-[#0D1E31]/96 backdrop-blur-xl border border-sky-300/45 dark:border-sky-200/20 shadow-2xl p-3 space-y-3 z-40"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-800 dark:text-sky-200">
                Tools &amp; Model
              </span>
              <button
                type="button"
                onClick={() => setToolsOpen(false)}
                className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-500 dark:text-sky-200/70 hover:bg-sky-500/15 cursor-pointer"
                aria-label="Close tools menu"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="composer-model-select"
                className="block text-[11px] font-medium text-slate-600 dark:text-sky-100/80"
              >
                Model
              </label>
              <select
                id="composer-model-select"
                value={settings.model ?? 'gemini-helium'}
                onChange={(e) => {
                  const nextModel = e.target.value as AppSettings['model'];
                  const patch: Partial<AppSettings> = { model: nextModel };
                  if (
                    nextModel === 'gemini-4-hydrogen' &&
                    settings.thinkingLevel === 'minimal'
                  ) {
                    patch.thinkingLevel = 'low';
                  } else if (
                    nextModel === 'gemini-3.5-flash-lite' &&
                    (settings.thinkingLevel === 'medium' || settings.thinkingLevel === 'high')
                  ) {
                    patch.thinkingLevel = 'low';
                  }
                  onUpdateSettings(patch);
                }}
                className="w-full rounded-xl bg-sky-50 dark:bg-[#132941] border border-sky-200 dark:border-sky-200/20 px-2.5 py-2 text-xs font-medium text-[#0E2338] dark:text-[#F0F7FF] focus:outline-none cursor-pointer"
                aria-label="Select model"
              >
                <option value="gemini-helium" className="bg-white dark:bg-[#0D1E31]">
                  Gemini Helium
                </option>
                <option value="gemini-4-hydrogen" className="bg-white dark:bg-[#0D1E31]">
                  Gemini 4 Hydrogen
                </option>
                <option value="gemini-3.5-flash-lite" className="bg-white dark:bg-[#0D1E31]">
                  Gemini 3.5 Flash Lite
                </option>
                {externalProviders.map((p) => (
                  <option key={p.id} value={p.id} className="bg-white dark:bg-[#0D1E31]">
                    {p.label} · {p.model}
                  </option>
                ))}
              </select>
            </div>

            {!isExternalModelSelected && (
              <>
                <div className="space-y-1.5">
                  <label
                    htmlFor="composer-thinking-select"
                    className="block text-[11px] font-medium text-slate-600 dark:text-sky-100/80"
                  >
                    Reasoning depth
                  </label>
                  <select
                    id="composer-thinking-select"
                    value={settings.thinkingLevel ?? 'medium'}
                    onChange={(e) =>
                      onUpdateSettings({
                        thinkingLevel: e.target.value as AppSettings['thinkingLevel'],
                      })
                    }
                    className="w-full rounded-xl bg-sky-50 dark:bg-[#132941] border border-sky-200 dark:border-sky-200/20 px-2.5 py-2 text-xs font-medium text-[#0E2338] dark:text-[#F0F7FF] focus:outline-none cursor-pointer"
                    aria-label="Reasoning depth"
                  >
                    {settings.model !== 'gemini-4-hydrogen' && (
                      <option value="minimal" className="bg-white dark:bg-[#0D1E31]">
                        Fast
                      </option>
                    )}
                    <option value="low" className="bg-white dark:bg-[#0D1E31]">
                      Low
                    </option>
                    {settings.model !== 'gemini-3.5-flash-lite' && (
                      <>
                        <option value="medium" className="bg-white dark:bg-[#0D1E31]">
                          Balanced
                        </option>
                        <option value="high" className="bg-white dark:bg-[#0D1E31]">
                          Deep
                        </option>
                      </>
                    )}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => onUpdateSettings({ enableSearch: !settings.enableSearch })}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                    settings.enableSearch
                      ? 'bg-sky-500/18 border-sky-400/55 text-[#0C253D] dark:text-sky-50'
                      : 'bg-sky-50/70 dark:bg-[#132941]/70 border-sky-200/70 dark:border-sky-200/15 text-slate-700 dark:text-sky-100/85 hover:bg-sky-500/12'
                  }`}
                  aria-label="Toggle Google Search grounding"
                  aria-pressed={Boolean(settings.enableSearch)}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="font-bold text-[12px] text-sky-700 dark:text-sky-200 w-4 text-center shrink-0">
                      G
                    </span>
                    <span className="font-medium truncate">Grounding with Google Search</span>
                  </span>
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border ${
                      settings.enableSearch
                        ? 'bg-sky-500 border-sky-400 text-white'
                        : 'border-slate-400/50 dark:border-sky-200/35'
                    }`}
                  >
                    {settings.enableSearch && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </span>
                </button>
              </>
            )}

            <div className="pt-1.5 border-t border-sky-200/60 dark:border-sky-200/15 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setToolsOpen(false);
                  imageInputRef.current?.click();
                }}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-sky-50/80 dark:bg-[#132941]/80 hover:bg-sky-500/15 text-[11.5px] font-medium text-[#0E2338] dark:text-[#EAF4FC] border border-sky-200/60 dark:border-sky-200/15 transition-colors cursor-pointer"
                aria-label="Attach image"
              >
                <ImagePlus className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
                <span>Image</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setToolsOpen(false);
                  onOpenMuse(prompt.trim() || undefined);
                }}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-sky-50/80 dark:bg-[#132941]/80 hover:bg-sky-500/15 text-[11.5px] font-medium text-[#0E2338] dark:text-[#EAF4FC] border border-sky-200/60 dark:border-sky-200/15 transition-colors cursor-pointer"
                aria-label="Run in Muse Agent"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
                <span>Muse Agent</span>
              </button>
            </div>
          </div>
        )}

        {/* Frosted crystalline icy-glass prompt card */}
        <div className="composer-ice-ring">
          <div className="composer-ice-surface overflow-hidden">
            <FrostCrackOverlay />

            {attachments.length > 0 && (
              <div className="relative z-10 px-4 pt-3.5 flex flex-wrap gap-2">
                {attachments.map((img) => (
                  <div
                    key={img.id}
                    className="relative group rounded-xl overflow-hidden border border-sky-300/60 dark:border-sky-200/30 w-14 h-14 shrink-0 shadow-sm"
                  >
                    <img
                      src={`data:${img.mimeType};base64,${img.data}`}
                      alt={img.name}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => onRemoveImage(img.id)}
                      className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer hover:bg-rose-600"
                      aria-label={`Remove ${img.name}`}
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <textarea
              ref={textareaRef}
              rows={2}
              value={prompt ?? ''}
              onPaste={handlePaste}
              onChange={(e) => {
                onPromptChange(e.target.value);
                setSlashIdx(0);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.min(e.target.scrollHeight, 180)}px`;
              }}
              onKeyDown={(e) => {
                if (showSlashMenu) {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSlashIdx((i) => (i + 1) % matchingSlash.length);
                    return;
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSlashIdx((i) => (i - 1 + matchingSlash.length) % matchingSlash.length);
                    return;
                  }
                  if (e.key === 'Tab' || e.key === 'Enter') {
                    e.preventDefault();
                    applySlashCommand(matchingSlash[activeSlash].cmd);
                    return;
                  }
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    onPromptChange('');
                    return;
                  }
                }
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || !e.shiftKey)) {
                  e.preventDefault();
                  onSend();
                }
              }}
              placeholder={
                viewMode === 'code'
                  ? 'Describe code to build or edit, or type / for commands...'
                  : 'Start typing a prompt, paste a screenshot, or type / for commands...'
              }
              className="relative z-10 w-full bg-transparent px-4 sm:px-5 pt-4 pb-2 text-[14.5px] leading-relaxed text-[#0E2338] dark:text-[#F0F7FF] placeholder:text-[#40627F] dark:placeholder:text-[#BDD4E8]/85 resize-none focus:outline-none focus-visible:outline-none max-h-44"
            />

            <div className="relative z-10 px-3 sm:px-4 pb-3 pt-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    setAttachOpen((o) => !o);
                  }}
                  aria-expanded={attachOpen}
                  className="composer-ice-chip w-8 h-8 rounded-full flex items-center justify-center text-[#12334F] dark:text-[#E6F2FD] hover:bg-white/80 dark:hover:bg-[#193B5C]/80 transition-colors cursor-pointer shrink-0"
                  title="Upload file or attach image"
                  aria-label="Upload file to workspace"
                >
                  <Plus className="w-4 h-4 stroke-[2]" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAttachOpen(false);
                    setToolsOpen((o) => !o);
                  }}
                  aria-expanded={toolsOpen}
                  aria-label="Open tools"
                  className="composer-ice-chip inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12.5px] font-medium text-[#102E4A] dark:text-[#EEF6FF] hover:bg-white/80 dark:hover:bg-[#1A3D5F]/80 transition-colors cursor-pointer shrink-0"
                >
                  <LayoutGrid className="w-3.5 h-3.5 shrink-0 opacity-90" />
                  <span>Tools</span>
                </button>

                {searchChipActive && (
                  <div className="composer-ice-chip inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1.5 rounded-full text-[12px] font-medium text-[#0F2C47] dark:text-[#EEF6FF] max-w-full min-w-0">
                    <span className="font-bold text-[12px] text-sky-700 dark:text-sky-200 leading-none shrink-0">
                      G
                    </span>
                    <span className="truncate max-w-[140px] sm:max-w-[230px]">
                      Grounding with Google Search
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ enableSearch: false })}
                      className="w-4.5 h-4.5 rounded-full flex items-center justify-center text-[#365975] dark:text-[#C5DCF0] hover:bg-black/10 dark:hover:bg-white/15 hover:text-[#0E2338] dark:hover:text-white transition-colors cursor-pointer shrink-0"
                      aria-label="Disable Google Search grounding"
                      title="Remove grounding"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {!searchChipActive && (
                  <button
                    type="button"
                    onClick={() => {
                      setAttachOpen(false);
                      setToolsOpen(true);
                    }}
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-medium text-[#1E4362] dark:text-[#CFE5F7]/90 hover:bg-white/35 dark:hover:bg-white/10 transition-colors cursor-pointer truncate max-w-[160px]"
                    title="Change model"
                  >
                    <span className="truncate">{activeModelLabel}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {voiceEnabled && (
                  <button
                    type="button"
                    onClick={onToggleVoice}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                      isListening
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'composer-ice-chip text-[#12334F] dark:text-[#E6F2FD] hover:bg-white/80 dark:hover:bg-[#193B5C]/80'
                    }`}
                    aria-label={isListening ? 'Stop listening' : 'Voice input'}
                    title={isListening ? 'Stop listening' : 'Voice input'}
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                )}

                {isGenerating ? (
                  <button
                    type="button"
                    onClick={onStop}
                    className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-sky-600 hover:bg-sky-500 text-white text-[12.5px] font-semibold transition-all cursor-pointer shadow-sm shrink-0"
                    aria-label="Stop generating"
                    title="Stop generating"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSend()}
                    disabled={!canSend}
                    className={`composer-ice-chip inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 rounded-full text-[12.5px] font-semibold transition-all cursor-pointer shrink-0 disabled:opacity-55 disabled:cursor-not-allowed ${
                      canSend
                        ? 'text-[#082035] dark:text-white bg-white/88 dark:bg-sky-400/28 border-sky-400/60 dark:border-sky-200/45 shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                        : 'text-[#183854] dark:text-[#D9ECFC]'
                    }`}
                    aria-label="Send message"
                  >
                    <span>Run</span>
                    <span className="hidden sm:inline font-mono text-[11px] font-normal opacity-80">
                      {isMac ? '⌘↵' : 'Ctrl ↵'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="hidden sm:flex items-center justify-between px-2 text-[10.5px] text-[#2E4863] dark:text-[#9DB6CE]">
          <span>
            <kbd className="font-mono text-[9.5px] opacity-90">Enter</kbd> /{' '}
            <kbd className="font-mono text-[9.5px] opacity-90">{isMac ? '⌘↵' : 'Ctrl+Enter'}</kbd> send ·{' '}
            <kbd className="font-mono text-[9.5px] opacity-90">/</kbd> commands ·{' '}
            <kbd className="font-mono text-[9.5px] opacity-90">⌘K</kbd> search
          </span>
          {prompt.length > 400 && (
            <span className="font-mono tabular-nums">{prompt.length.toLocaleString()} chars</span>
          )}
        </div>
      </div>
    </footer>
  );
}
