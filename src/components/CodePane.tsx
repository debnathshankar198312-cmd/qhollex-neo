import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  Globe,
  Maximize2,
  Minimize2,
  Monitor,
  Play,
  Plus,
  Redo2,
  RotateCw,
  Save,
  Search,
  Smartphone,
  Tablet,
  Undo2,
  X,
} from 'lucide-react';
import { tokenizeCode, TOKEN_CLASS_MAP } from '../lib/syntaxHighlight';
import { detectFileLanguage, formatFileSize } from '../lib/workspaceTools';
import type { CodeThemeMode, ExportFormat, PaneTab } from '../types';
import { MarkdownRenderer } from './MarkdownRenderer';

export interface FileCheckResult {
  ok: boolean;
  summary: string;
  detail?: string;
}

type PreviewViewport = 'desktop' | 'tablet' | 'mobile';

interface CodePaneProps {
  visible: boolean;
  widthPct: number;
  activeFile: string | null;
  openTabs: string[];
  content: string;
  paneTab: PaneTab;
  canUndo: boolean;
  canRedo: boolean;
  isDirty: boolean;
  editorFontSize?: 12 | 13 | 14;
  editorWordWrap?: boolean;
  codeTheme?: CodeThemeMode;
  checkResult?: FileCheckResult | null;
  onSelectTab: (path: string) => void;
  onCloseTab: (path: string) => void;
  onTabChange: (tab: PaneTab) => void;
  onChange: (next: string) => void;
  onSave: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onExport: (format: ExportFormat) => void;
  onCreateFile: () => void;
  onRunChecks: () => void;
  onDismissCheck?: () => void;
  onClose: () => void;
}

export function CodePane({
  visible,
  widthPct,
  activeFile,
  openTabs,
  content,
  paneTab,
  canUndo,
  canRedo,
  isDirty,
  editorFontSize = 13,
  editorWordWrap = false,
  codeTheme = 'carbon',
  checkResult,
  onSelectTab,
  onCloseTab,
  onTabChange,
  onChange,
  onSave,
  onUndo,
  onRedo,
  onExport,
  onCreateFile,
  onRunChecks,
  onDismissCheck,
  onClose,
}: CodePaneProps) {
  const [format, setFormat] = useState<ExportFormat>('native');
  const [fullscreen, setFullscreen] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [copied, setCopied] = useState(false);
  const [viewport, setViewport] = useState<PreviewViewport>('desktop');
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findIndex, setFindIndex] = useState(0);
  const [cursor, setCursor] = useState({ line: 1, col: 1 });

  const lineNumRef = useRef<HTMLPreElement | null>(null);
  const highlightRef = useRef<HTMLPreElement | null>(null);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);

  const safeContent = content ?? '';
  const lineCount = useMemo(() => Math.max(1, safeContent.split('\n').length), [safeContent]);
  const lineNumbersText = useMemo(
    () => Array.from({ length: lineCount }, (_, i) => i + 1).join('\n'),
    [lineCount]
  );

  const fileExt = useMemo(() => {
    if (!activeFile) return 'text';
    const parts = activeFile.split('.');
    return parts.length > 1 ? parts[parts.length - 1] : 'text';
  }, [activeFile]);

  const highlightedTokens = useMemo(
    () => (paneTab === 'code' ? tokenizeCode(safeContent, fileExt) : []),
    [paneTab, safeContent, fileExt]
  );

  const byteSize = useMemo(() => new Blob([safeContent]).size, [safeContent]);

  const findMatches = useMemo(() => {
    if (!findQuery.trim()) return [];
    const out: number[] = [];
    const needle = findQuery.toLowerCase();
    const hay = safeContent.toLowerCase();
    let idx = hay.indexOf(needle);
    while (idx !== -1 && out.length < 200) {
      out.push(idx);
      idx = hay.indexOf(needle, idx + Math.max(1, needle.length));
    }
    return out;
  }, [safeContent, findQuery]);

  if (!visible) return null;

  const isHtml = Boolean(activeFile && /\.html?$/i.test(activeFile));
  const isSvg = Boolean(activeFile && /\.svg$/i.test(activeFile));
  const isMd = Boolean(activeFile && /\.md$/i.test(activeFile));

  const updateCursor = (target: HTMLTextAreaElement) => {
    const pos = target.selectionStart || 0;
    const before = target.value.slice(0, pos);
    const lines = before.split('\n');
    setCursor({ line: lines.length, col: lines[lines.length - 1].length + 1 });
  };

  const jumpToMatch = (idxInList: number) => {
    if (findMatches.length === 0 || !editorRef.current) return;
    const wrapped = ((idxInList % findMatches.length) + findMatches.length) % findMatches.length;
    setFindIndex(wrapped);
    const start = findMatches[wrapped];
    const end = start + findQuery.length;
    editorRef.current.focus();
    editorRef.current.setSelectionRange(start, end);
    updateCursor(editorRef.current);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onSave();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      setFindOpen(true);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      if (e.shiftKey) {
        const lineStart = safeContent.lastIndexOf('\n', start - 1) + 1;
        if (safeContent.slice(lineStart, lineStart + 2) === '  ') {
          const next = safeContent.slice(0, lineStart) + safeContent.slice(lineStart + 2);
          onChange(next);
          requestAnimationFrame(() => {
            if (editorRef.current) {
              editorRef.current.selectionStart = Math.max(lineStart, start - 2);
              editorRef.current.selectionEnd = Math.max(lineStart, end - 2);
            }
          });
        }
      } else {
        const next = safeContent.slice(0, start) + '  ' + safeContent.slice(end);
        onChange(next);
        requestAnimationFrame(() => {
          if (editorRef.current) {
            editorRef.current.selectionStart = start + 2;
            editorRef.current.selectionEnd = start + 2;
          }
        });
      }
    }
  };

  const handleScroll = () => {
    if (!editorRef.current) return;
    if (lineNumRef.current) {
      lineNumRef.current.scrollTop = editorRef.current.scrollTop;
    }
    if (highlightRef.current) {
      highlightRef.current.scrollTop = editorRef.current.scrollTop;
      highlightRef.current.scrollLeft = editorRef.current.scrollLeft;
    }
  };

  const handleCopyFile = () => {
    navigator.clipboard?.writeText(safeContent).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const svgSrcDoc = `<!doctype html><html><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0e0e1a;padding:24px;box-sizing:border-box;">${safeContent}</body></html>`;

  const wrapClass = editorWordWrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre';
  const viewportWidthClass =
    viewport === 'mobile'
      ? 'w-[390px] max-w-full border-x border-[#DFDCEB] dark:border-[#2C2A4A] shadow-lg'
      : viewport === 'tablet'
        ? 'w-[768px] max-w-full border-x border-[#DFDCEB] dark:border-[#2C2A4A] shadow-lg'
        : 'w-full';

  const paneBgClass =
    codeTheme === 'blueprint'
      ? 'bg-[#EDF3FC] dark:bg-[#071122]'
      : codeTheme === 'forest'
        ? 'bg-[#F0F7F4] dark:bg-[#07100D]'
        : codeTheme === 'aurora'
          ? 'bg-[#F5F4FB] dark:bg-[#0E0E1A]'
          : 'bg-[#F3F6FA] dark:bg-[#090D14]';
  const headerBgClass =
    codeTheme === 'blueprint'
      ? 'bg-white/92 dark:bg-[#09152B]/95'
      : codeTheme === 'forest'
        ? 'bg-white/92 dark:bg-[#091410]/95'
        : codeTheme === 'aurora'
          ? 'bg-white/90 dark:bg-[#111021]/95'
          : 'bg-white/92 dark:bg-[#0C111B]/95';
  const editorBgClass =
    codeTheme === 'blueprint'
      ? 'bg-white dark:bg-[#060E1C]'
      : codeTheme === 'forest'
        ? 'bg-white dark:bg-[#060D0A]'
        : codeTheme === 'aurora'
          ? 'bg-white dark:bg-[#0B0B14]'
          : 'bg-white dark:bg-[#070B12]';

  return (
    <aside
      style={!fullscreen && typeof window !== 'undefined' && window.innerWidth >= 1024 ? { width: `${widthPct}%` } : undefined}
      className={`${
        fullscreen
          ? 'fixed inset-0 z-50 w-screen h-screen flex'
          : 'fixed inset-0 z-40 flex lg:static lg:inset-auto lg:z-auto lg:h-full lg:shrink-0 lg:min-w-[320px]'
      } flex-col ${paneBgClass} backdrop-blur-md border-l border-[#DFDCEB] dark:border-[#1E2736]`}
    >
      {/* Top Header */}
      <div className={`h-12 px-3 border-b border-[#DFDCEB] dark:border-[#1E2736] flex items-center justify-between gap-2 shrink-0 ${headerBgClass}`}>
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center p-0.5 rounded-lg bg-[#EAE8F5] dark:bg-[#1A192E] border border-[#D7D3E8] dark:border-[#2C2A4A] shrink-0">
            <button
              type="button"
              onClick={() => onTabChange('preview')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                paneTab === 'preview'
                  ? 'bg-[#8B5CF6] text-white shadow-xs'
                  : 'text-[#5E5A76] dark:text-[#9D9AB5] hover:text-[#171625] dark:hover:text-[#F1F0F8]'
              }`}
            >
              <Globe className="w-3 h-3" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('code')}
              className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                paneTab === 'code'
                  ? 'bg-[#8B5CF6] text-white shadow-xs'
                  : 'text-[#5E5A76] dark:text-[#9D9AB5] hover:text-[#171625] dark:hover:text-[#F1F0F8]'
              }`}
            >
              Code
            </button>
          </div>
          {isDirty && (
            <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400 whitespace-nowrap" title="Unsaved changes">
              Unsaved
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={!activeFile}
            onClick={onRunChecks}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-600/12 hover:bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 disabled:opacity-35 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
            title="Run checks on current workspace"
          >
            <Play className="w-3 h-3" />
            <span className="hidden sm:inline">Check</span>
          </button>

          {paneTab === 'code' && (
            <button
              type="button"
              onClick={() => setFindOpen((v) => !v)}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                findOpen
                  ? 'bg-[#8B5CF6]/18 text-[#7C3AED] dark:text-[#A78BFA]'
                  : 'text-[#5E5A76] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#1F1E36]'
              }`}
              title="Find in file (Cmd/Ctrl+F)"
              aria-label="Find in file"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            className="p-1.5 rounded-md text-[#5E5A76] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#1F1E36] disabled:opacity-30 transition-colors cursor-pointer"
            title="Undo"
            aria-label="Undo"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            className="p-1.5 rounded-md text-[#5E5A76] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#1F1E36] disabled:opacity-30 transition-colors cursor-pointer"
            title="Redo"
            aria-label="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          {isDirty && (
            <button
              type="button"
              onClick={onSave}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium transition-colors cursor-pointer"
              title="Save (Cmd/Ctrl+S)"
              aria-label="Save file"
            >
              <Save className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            className="hidden sm:inline-flex p-1.5 rounded-md text-[#5E5A76] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#1F1E36] transition-colors cursor-pointer"
            title={fullscreen ? 'Exit full screen' : 'Full screen'}
            aria-label={fullscreen ? 'Exit full screen' : 'Full screen'}
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setFullscreen(false);
              onClose();
            }}
            className="p-1.5 rounded-md text-[#5E5A76] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#1F1E36] hover:text-rose-500 transition-colors cursor-pointer"
            title="Close pane"
            aria-label="Close pane"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Multi-file Tab Strip */}
      {openTabs.length > 0 && (
        <div className="flex items-center gap-0.5 px-2 pt-1.5 border-b border-[#DFDCEB] dark:border-[#1F1E36] bg-[#EAE8F5]/70 dark:bg-[#0C0C16] overflow-x-auto shrink-0">
          {openTabs.map((tabPath) => {
            const active = tabPath === activeFile;
            const fileName = tabPath.split('/').pop() || tabPath;
            return (
              <div
                key={tabPath}
                className={`group flex items-center gap-1.5 pl-2.5 pr-1.5 py-1.5 rounded-t-md border border-b-0 text-[11.5px] font-mono transition-colors shrink-0 ${
                  active
                    ? 'bg-white dark:bg-[#0E0E1A] border-[#D7D3E8] dark:border-[#2C2A4A] text-[#5B21B6] dark:text-[#DDD6FE] font-medium'
                    : 'border-transparent text-[#64607C] dark:text-[#8E8BA8] hover:bg-white/60 dark:hover:bg-[#161527]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectTab(tabPath)}
                  className="truncate max-w-[130px] cursor-pointer"
                  title={tabPath}
                >
                  {fileName}
                </button>
                <button
                  type="button"
                  onClick={() => onCloseTab(tabPath)}
                  className="p-0.5 rounded hover:bg-[#E3E0F2] dark:hover:bg-[#24223D] opacity-60 group-hover:opacity-100 cursor-pointer"
                  aria-label={`Close ${tabPath}`}
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            );
          })}
          <button
            type="button"
            onClick={onCreateFile}
            className="ml-1 mb-1 p-1 rounded text-[#5E5A76] dark:text-[#9D9AB5] hover:bg-white/70 dark:hover:bg-[#1F1E36] cursor-pointer shrink-0"
            title="New file"
            aria-label="New file"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Address / Viewport / Export Bar */}
      <div className="px-3 py-1.5 border-b border-[#DFDCEB] dark:border-[#1F1E36] bg-[#EFEDF8]/90 dark:bg-[#0E0E1A]/85 flex items-center gap-1.5 shrink-0">
        {paneTab === 'preview' && isHtml && (
          <div className="flex items-center p-0.5 rounded-md bg-white/85 dark:bg-[#161527] border border-[#D7D3E8] dark:border-[#2C2A4A] shrink-0">
            {(
              [
                { id: 'desktop', icon: Monitor, label: 'Desktop width' },
                { id: 'tablet', icon: Tablet, label: 'Tablet width (768px)' },
                { id: 'mobile', icon: Smartphone, label: 'Mobile width (390px)' },
              ] as const
            ).map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setViewport(id)}
                className={`p-1 rounded transition-colors cursor-pointer ${
                  viewport === id
                    ? 'bg-[#8B5CF6] text-white'
                    : 'text-[#5E5A76] dark:text-[#9D9AB5] hover:text-[#171625] dark:hover:text-white'
                }`}
                title={label}
                aria-label={label}
              >
                <Icon className="w-3 h-3" />
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => setRefreshNonce((n) => n + 1)}
          className="p-1 rounded text-[#5E5A76] dark:text-[#9D9AB5] hover:bg-[#E3E0F2] dark:hover:bg-[#1F1E36] transition-colors cursor-pointer shrink-0"
          title="Reload preview"
          aria-label="Reload preview"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>

        <div className="flex-1 min-w-0 px-2.5 py-1 rounded-md bg-white/90 dark:bg-[#161527] border border-[#D7D3E8] dark:border-[#2C2A4A] font-mono text-[11px] text-[#3C3854] dark:text-[#C9C6E0] truncate">
          {activeFile ? `workspace://${activeFile}` : 'workspace://empty'}
        </div>

        <button
          type="button"
          disabled={!activeFile}
          onClick={handleCopyFile}
          className="p-1 rounded text-[#5E5A76] dark:text-[#9D9AB5] hover:bg-[#E3E0F2] dark:hover:bg-[#1F1E36] disabled:opacity-35 transition-colors cursor-pointer shrink-0"
          title="Copy file contents"
          aria-label="Copy file contents"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
        </button>

        <div className="relative flex items-center shrink-0">
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as ExportFormat)}
            className="appearance-none text-[11px] rounded-md bg-white/90 dark:bg-[#161527] border border-[#D7D3E8] dark:border-[#2C2A4A] pl-2 pr-5 py-1 text-[#3C3854] dark:text-[#C9C6E0] focus:outline-none focus:border-[#8B5CF6] cursor-pointer"
            aria-label="Export format"
          >
            <option value="native">Raw</option>
            <option value="pdf">PDF</option>
            <option value="png">PNG</option>
            <option value="svg">SVG</option>
            <option value="doc">Word</option>
            <option value="txt">TXT</option>
            <option value="md">MD</option>
            <option value="csv">CSV</option>
            <option value="json">JSON</option>
          </select>
          <ChevronDown className="w-3 h-3 text-[#716E88] pointer-events-none absolute right-1.5" />
        </div>

        <button
          type="button"
          onClick={() => onExport(format)}
          disabled={!activeFile}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-40 text-white text-[11px] font-medium transition-colors cursor-pointer shrink-0"
          title="Export current file"
          aria-label="Export current file"
        >
          <Download className="w-3 h-3" />
        </button>
      </div>

      {/* Inline Check Result Banner */}
      {checkResult && (
        <div
          className={`px-3 py-2 border-b text-xs flex items-start justify-between gap-2 shrink-0 ${
            checkResult.ok
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-200'
          }`}
        >
          <div className="flex items-start gap-2 min-w-0">
            {checkResult.ok ? (
              <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            )}
            <div className="min-w-0">
              <div className="font-medium">{checkResult.summary}</div>
              {checkResult.detail && (
                <pre className="mt-0.5 font-mono text-[11px] whitespace-pre-wrap opacity-85">
                  {checkResult.detail}
                </pre>
              )}
            </div>
          </div>
          {onDismissCheck && (
            <button
              type="button"
              onClick={onDismissCheck}
              className="p-0.5 rounded hover:bg-black/10 cursor-pointer shrink-0"
              aria-label="Dismiss check result"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Find Bar */}
      {paneTab === 'code' && findOpen && (
        <div className="px-3 py-1.5 border-b border-[#DFDCEB] dark:border-[#1F1E36] bg-white dark:bg-[#141326] flex items-center gap-2 shrink-0">
          <Search className="w-3.5 h-3.5 text-[#716E88] shrink-0" />
          <input
            autoFocus
            type="text"
            value={findQuery}
            onChange={(e) => {
              setFindQuery(e.target.value);
              setFindIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') jumpToMatch(e.shiftKey ? findIndex - 1 : findIndex + 1);
              if (e.key === 'Escape') setFindOpen(false);
            }}
            placeholder="Find in file..."
            className="flex-1 min-w-0 bg-transparent text-xs text-[#171625] dark:text-[#F1F0F8] focus:outline-none"
          />
          <span className="font-mono text-[11px] text-[#716E88] tabular-nums shrink-0">
            {findMatches.length > 0 ? `${findIndex + 1}/${findMatches.length}` : '0 matches'}
          </span>
          <button
            type="button"
            disabled={findMatches.length === 0}
            onClick={() => jumpToMatch(findIndex + 1)}
            className="px-2 py-0.5 rounded border border-[#D7D3E8] dark:border-[#2C2A4A] text-[11px] disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
          <button
            type="button"
            onClick={() => setFindOpen(false)}
            className="p-0.5 rounded hover:bg-[#EAE8F5] dark:hover:bg-[#1F1E36] cursor-pointer"
            aria-label="Close find"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Body */}
      <div className="flex-1 min-h-0 flex flex-col">
        {!activeFile ? (
          <div className="flex-1 p-6 flex flex-col items-center justify-center text-center gap-3 text-xs text-[#5E5A76] dark:text-[#9D9AB5]">
            <div>No file selected in the workspace.</div>
            <button
              type="button"
              onClick={onCreateFile}
              className="px-3 py-1.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-medium cursor-pointer"
            >
              Create a file
            </button>
          </div>
        ) : paneTab === 'code' ? (
          <div className={`flex-1 min-h-0 flex ${editorBgClass}`}>
            <pre
              ref={lineNumRef}
              aria-hidden="true"
              style={{ fontSize: `${editorFontSize}px`, lineHeight: 1.6 }}
              className="w-11 py-3.5 pr-2.5 text-right font-mono text-[#8E8BA8] dark:text-[#4D4A6B] select-none overflow-hidden border-r border-[#EAE8F5] dark:border-[#1D1C33] shrink-0 tabular-nums"
            >
              {lineNumbersText}
            </pre>
            <div className="relative flex-1 min-w-0 overflow-hidden">
              <pre
                ref={highlightRef}
                aria-hidden="true"
                style={{ fontSize: `${editorFontSize}px`, lineHeight: 1.6 }}
                className={`code-editor-layer absolute inset-0 m-0 py-3.5 px-3.5 pointer-events-none overflow-hidden ${wrapClass}`}
              >
                {highlightedTokens.map((tok, i) => (
                  <span key={i} className={TOKEN_CLASS_MAP[tok.kind]}>
                    {tok.text}
                  </span>
                ))}
                {'\n'}
              </pre>
              <textarea
                ref={editorRef}
                value={safeContent}
                onChange={(e) => {
                  onChange(e.target.value);
                  updateCursor(e.currentTarget);
                }}
                onKeyDown={handleKeyDown}
                onKeyUp={(e) => updateCursor(e.currentTarget)}
                onClick={(e) => updateCursor(e.currentTarget)}
                onScroll={handleScroll}
                spellCheck={false}
                style={{ fontSize: `${editorFontSize}px`, lineHeight: 1.6 }}
                className={`code-editor-layer code-editor-textarea relative z-10 w-full h-full py-3.5 px-3.5 focus:outline-none overflow-auto ${wrapClass}`}
                aria-label={`Code editor for ${activeFile}`}
              />
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 bg-[#EAE8F5]/60 dark:bg-[#0A0A12] overflow-auto flex justify-center">
            {isHtml ? (
              <iframe
                key={`html-${activeFile}-${refreshNonce}`}
                title={`Preview ${activeFile}`}
                sandbox="allow-scripts allow-forms allow-modals"
                srcDoc={safeContent}
                className={`h-full bg-white border-0 transition-all duration-200 ${viewportWidthClass}`}
              />
            ) : isSvg ? (
              <iframe
                key={`svg-${activeFile}-${refreshNonce}`}
                title={`Preview ${activeFile}`}
                sandbox=""
                srcDoc={svgSrcDoc}
                className="w-full h-full border-0"
              />
            ) : isMd ? (
              <div className="w-full p-6 max-w-2xl mx-auto">
                <MarkdownRenderer content={safeContent} />
              </div>
            ) : (
              <div className="w-full p-5 space-y-3">
                <div className="text-xs text-[#5E5A76] dark:text-[#9D9AB5]">
                  Syntax-highlighted view for{' '}
                  <span className="font-mono text-[#171625] dark:text-[#F1F0F8]">{activeFile}</span> · Create an{' '}
                  <span className="font-mono text-[#7C3AED] dark:text-[#A78BFA]">.html</span>,{' '}
                  <span className="font-mono text-[#7C3AED] dark:text-[#A78BFA]">.svg</span>, or{' '}
                  <span className="font-mono text-[#7C3AED] dark:text-[#A78BFA]">.md</span> file for rendered preview.
                </div>
                <pre className="p-4 rounded-lg bg-white dark:bg-[#141326] border border-[#D7D3E8] dark:border-[#2C2A4A] font-mono text-[12px] leading-relaxed overflow-auto whitespace-pre-wrap">
                  {tokenizeCode(safeContent, fileExt).map((tok, i) => (
                    <span key={i} className={TOKEN_CLASS_MAP[tok.kind]}>
                      {tok.text}
                    </span>
                  ))}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Status Info (real file metrics only) */}
      <div className="h-7 px-3 border-t border-[#DFDCEB] dark:border-[#1F1E36] bg-[#EFEDF8]/90 dark:bg-[#111021] flex items-center justify-between gap-2 text-[10.5px] font-mono text-[#64607C] dark:text-[#8E8BA8] shrink-0 tabular-nums">
        <div className="flex items-center gap-3 min-w-0">
          <span>{activeFile ? detectFileLanguage(activeFile) : 'No file'}</span>
          {paneTab === 'code' && activeFile && (
            <span>
              Ln {cursor.line}, Col {cursor.col}
            </span>
          )}
        </div>
        {activeFile && (
          <div className="flex items-center gap-3 shrink-0">
            <span>{lineCount} lines</span>
            <span>{formatFileSize(byteSize)}</span>
          </div>
        )}
      </div>
    </aside>
  );
}
