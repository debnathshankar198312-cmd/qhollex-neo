import { useEffect, useState, type RefObject } from 'react';
import {
  ArrowDown,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  Pencil,
  RotateCw,
  Terminal,
  Trash2,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import { STARTER_PROMPTS, formatDuration } from '../lib/defaults';
import { copyToClipboard, exportContentAsFile } from '../lib/exporters';
import { MarkdownRenderer } from './MarkdownRenderer';
import type { ChatImageAttachment, ChatMessage, ViewMode } from '../types';

const STARTER_IMAGES = [
  '/src/assets/images/intro_agent_constellation_1798045763386.jpg',
  '/src/assets/images/intro_aurora_horizon_1798045764088.jpg',
  '/src/assets/images/intro_frost_circuit_1798045761749.jpg',
  '/src/assets/images/intro_holo_workspace_1798045761959.jpg',
];

interface ChatFeedProps {
  scrollRef: RefObject<HTMLDivElement | null>;
  viewMode: ViewMode;
  messages: ChatMessage[];
  elapsedTicker: number;
  trackEnabled: boolean;
  voiceEnabled: boolean;
  speakingMsgId: string | null;
  onSelectStarter: (prompt: string) => void;
  onOpenCode: (code: string, lang: string) => void;
  onSpeak: (msgId: string, text: string) => void;
  onRetry: (assistantMsgId: string, previousUserText: string) => void;
  onEditUserMessage: (msgId: string, nextText: string) => void;
  onDeleteMessage: (msgId: string) => void;
  onNotify: (msg: string) => void;
}

export function ChatFeed({
  scrollRef,
  viewMode,
  messages,
  elapsedTicker,
  trackEnabled,
  voiceEnabled,
  speakingMsgId,
  onSelectStarter,
  onOpenCode,
  onSpeak,
  onRetry,
  onEditUserMessage,
  onDeleteMessage,
  onNotify,
}: ChatFeedProps) {
  const [expandedUserMsgs, setExpandedUserMsgs] = useState<Record<string, boolean>>({});
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [lightboxImg, setLightboxImg] = useState<ChatImageAttachment | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
      setShowScrollBottom(distance > 220);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => el.removeEventListener('scroll', onScroll);
  }, [scrollRef, messages.length]);

  const scrollToBottom = () => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  };

  return (
    <div className="relative flex-1 min-h-0 flex flex-col">
      <main ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4 sm:py-8 space-y-5 sm:space-y-6">
          {messages.length === 0 ? (
            <div className="py-2 sm:py-10 space-y-5 sm:space-y-7">
              <div className="space-y-2.5 sm:space-y-4">
                <div className="flex items-center gap-2.5 sm:gap-3">
                  <img
                    src="/assets/aistudio/image_863acf9_fa16ccdf.jpg"
                    alt="Qholax Neo logo"
                    className="w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl object-cover border border-[#8B5CF6]/40 bg-[#0B0D14] shadow-lg shrink-0"
                  />
                  <span className="font-display font-semibold text-sm tracking-wide text-[#6D28D9] dark:text-[#C4B5FD]">
                    Qholax Neo
                  </span>
                </div>
                <h1 className="font-display text-xl sm:text-3xl font-semibold tracking-tight text-[#171625] dark:text-[#F4F3FA] text-balance drop-shadow-xs">
                  {viewMode === 'code'
                    ? 'Write, edit, and preview code live.'
                    : 'Think, plan, and build faster.'}
                </h1>
                <p className="text-[13px] sm:text-[15px] text-[#4E4A66] dark:text-[#C4C1DA] max-w-xl leading-relaxed">
                  {viewMode === 'code'
                    ? 'Inspect starter files, fix bugs, generate SVG graphics, and render interactive HTML right beside the conversation.'
                    : 'Ask technical questions, attach screenshots for analysis, ground answers in web search, or jump into Code mode anytime.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3.5">
                {STARTER_PROMPTS[viewMode].map((card, idx) => {
                  const bgSrc = STARTER_IMAGES[idx % STARTER_IMAGES.length];
                  return (
                    <button
                      key={card.title}
                      type="button"
                      onClick={() => onSelectStarter(card.prompt)}
                      className="group relative text-left rounded-xl overflow-hidden border border-[#DFDCEB] dark:border-[#2B2848] hover:border-[#8B5CF6] dark:hover:border-[#A78BFA]/80 transition-all cursor-pointer min-h-[82px] sm:min-h-[112px] bg-[#161527]"
                    >
                      <img
                        src={bgSrc}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover opacity-75 group-hover:scale-[1.03] transition-transform duration-300"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B14]/92 via-[#0B0B14]/72 to-[#0B0B14]/45" />
                      <div className="relative z-10 p-3 sm:p-4 flex flex-col justify-end h-full">
                        <div className="font-display text-[13.5px] sm:text-sm font-semibold text-white">
                          {card.title}
                        </div>
                        <div className="text-[11.5px] sm:text-xs text-[#D5D2EB] mt-0.5 sm:mt-1 leading-snug">
                          {card.subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            messages.map((msg, index) => {
              if (msg.role === 'user') {
                const isLong = msg.content.length > 260 || msg.content.split('\n').length > 4;
                const expanded = Boolean(expandedUserMsgs[msg.id]);
                const isEditing = editingMsgId === msg.id;

                return (
                  <div
                    key={msg.id}
                    className="group rounded-xl bg-white/90 dark:bg-[#161722]/90 backdrop-blur-sm border border-[#DFDCEB] dark:border-[#2B2D3F] px-4 py-3 text-[14px] leading-relaxed text-[#171625] dark:text-[#F1F0F8] shadow-sm space-y-2.5"
                  >
                    {msg.images && msg.images.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {msg.images.map((img) => (
                          <button
                            key={img.id}
                            type="button"
                            onClick={() => setLightboxImg(img)}
                            className="rounded-lg overflow-hidden border border-[#D7D3E8] dark:border-[#323052] hover:border-[#8B5CF6] transition-colors cursor-pointer shrink-0"
                            title={`Inspect ${img.name}`}
                          >
                            <img
                              src={`data:${img.mimeType};base64,${img.data}`}
                              alt={img.name}
                              className="h-20 w-20 object-cover block"
                            />
                          </button>
                        ))}
                      </div>
                    )}

                    {isEditing ? (
                      <div className="space-y-2">
                        <textarea
                          autoFocus
                          rows={3}
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && editingText.trim()) {
                              onEditUserMessage(msg.id, editingText.trim());
                              setEditingMsgId(null);
                            }
                            if (e.key === 'Escape') setEditingMsgId(null);
                          }}
                          className="w-full p-2.5 rounded-lg bg-[#F5F4FB] dark:bg-[#0D0D1A] border border-[#8B5CF6] text-[13.5px] focus:outline-none resize-y"
                        />
                        <div className="flex items-center justify-end gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => setEditingMsgId(null)}
                            className="px-2.5 py-1 rounded-md bg-[#EAE8F5] dark:bg-[#23213D] text-[#3C3854] dark:text-[#C9C6E0] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={!editingText.trim()}
                            onClick={() => {
                              onEditUserMessage(msg.id, editingText.trim());
                              setEditingMsgId(null);
                            }}
                            className="px-3 py-1 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-medium disabled:opacity-40 cursor-pointer"
                          >
                            Save &amp; resubmit
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {msg.content && (
                          <div className={`whitespace-pre-wrap ${isLong && !expanded ? 'line-clamp-4' : ''}`}>
                            {msg.content}
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <div>
                            {isLong && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedUserMsgs((prev) => ({
                                    ...prev,
                                    [msg.id]: !prev[msg.id],
                                  }))
                                }
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#6D6985] dark:text-[#9D9AB5] hover:text-[#171625] dark:hover:text-[#F1F0F8] cursor-pointer"
                              >
                                <span>{expanded ? 'Show less' : 'Show more'}</span>
                                <ChevronDown
                                  className={`w-3.5 h-3.5 transition-transform ${
                                    expanded ? 'rotate-180' : ''
                                  }`}
                                />
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity text-[#6D6985] dark:text-[#9D9AB5]">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMsgId(msg.id);
                                setEditingText(msg.content);
                              }}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] hover:bg-[#EAE8F5] dark:hover:bg-[#23213D] hover:text-[#171625] dark:hover:text-white cursor-pointer"
                              title="Edit and resubmit"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteMessage(msg.id)}
                              className="p-1 rounded hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                              title="Delete message"
                              aria-label="Delete message"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                );
              }

              return (
                <div key={msg.id} className="space-y-2.5">
                  {msg.pending ? (
                    <div className="inline-flex items-center gap-2 text-xs text-[#55526B] dark:text-[#C4C1DA]">
                      <span className="font-semibold text-[#171625] dark:text-[#F1F0F8]">
                        Working
                      </span>
                      <span>for</span>
                      <span className="font-mono text-[11.5px] tabular-nums text-[#7C3AED] dark:text-[#A78BFA]">
                        {formatDuration(elapsedTicker)}
                      </span>
                      <span className="text-[#6D6985]">·</span>
                      <span className="truncate">{msg.phase || 'Generating...'}</span>
                    </div>
                  ) : (
                    trackEnabled &&
                    msg.elapsedMs !== undefined && (
                      <details className="group text-xs text-[#5E5A76] dark:text-[#B4B0CC]">
                        <summary className="cursor-pointer list-none inline-flex items-center gap-1.5 hover:text-[#171625] dark:hover:text-[#F1F0F8] transition-colors">
                          <ChevronRight className="w-3.5 h-3.5 transition-transform group-open:rotate-90" />
                          <span>
                            <strong className="font-semibold text-[#3C3854] dark:text-[#DDD9F0]">
                              Worked
                            </strong>{' '}
                            for{' '}
                            <span className="font-mono tabular-nums text-[#7C3AED] dark:text-[#A78BFA]">
                              {formatDuration(msg.elapsedMs)}
                            </span>
                            {msg.track && msg.track.length > 0 && (
                              <>
                                {' · '}
                                {msg.track.length} step{msg.track.length === 1 ? '' : 's'}
                              </>
                            )}
                          </span>
                        </summary>
                        {msg.track && msg.track.length > 0 && (
                          <div className="mt-2 ml-1.5 pl-3 border-l border-[#DFDCEB] dark:border-[#2B2848] space-y-1.5">
                            {msg.track.map((step, sIdx) => (
                              <div
                                key={sIdx}
                                className="flex items-center justify-between gap-3 text-[11.5px]"
                              >
                                <span className="flex items-center gap-1.5 min-w-0">
                                  {step.kind === 'command' ? (
                                    <Terminal className="w-3 h-3 text-[#7C3AED] dark:text-[#A78BFA] shrink-0" />
                                  ) : step.kind === 'search' ? (
                                    <Globe className="w-3 h-3 text-[#7C3AED] dark:text-[#A78BFA] shrink-0" />
                                  ) : (
                                    <Wrench className="w-3 h-3 text-[#6D6985] shrink-0" />
                                  )}
                                  <span className="font-medium text-[#3C3854] dark:text-[#DDD9F0] shrink-0">
                                    {step.label}
                                  </span>
                                  {step.detail && (
                                    <span className="font-mono text-[#6D6985] truncate">
                                      {step.detail}
                                    </span>
                                  )}
                                </span>
                                {step.durationMs !== undefined && (
                                  <span className="font-mono text-[11px] tabular-nums text-[#6D6985] shrink-0">
                                    {formatDuration(step.durationMs)}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </details>
                    )
                  )}

                  {msg.tools && msg.tools.length > 0 && (
                    <details className="group text-xs text-[#5E5A76] dark:text-[#B4B0CC]">
                      <summary className="cursor-pointer list-none inline-flex items-center gap-1.5 hover:text-[#171625] dark:hover:text-[#F1F0F8] transition-colors">
                        <ChevronRight className="w-3.5 h-3.5 transition-transform group-open:rotate-90" />
                        <span>
                          {msg.tools.length} workspace action{msg.tools.length === 1 ? '' : 's'}
                        </span>
                      </summary>
                      <div className="mt-2 space-y-2">
                        {msg.tools.map((t) => (
                          <div
                            key={t.id}
                            className="rounded-lg bg-white/88 dark:bg-[#0E0E1A]/90 backdrop-blur-sm border border-[#DFDCEB] dark:border-[#2B2848] p-2.5"
                          >
                            <div className="flex items-center justify-between text-[11.5px] font-mono mb-1">
                              <span className="text-[#7C3AED] dark:text-[#A78BFA] font-medium">
                                {t.name}
                              </span>
                              <span className="text-[#6D6985] tabular-nums">
                                {formatDuration(t.durationMs)}
                              </span>
                            </div>
                            <pre className="text-[11px] font-mono text-[#55526B] dark:text-[#9D9AB5] overflow-x-auto max-h-36">
                              {JSON.stringify(t.result, null, 2)}
                            </pre>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}

                  {msg.error && (
                    <div className="rounded-xl bg-rose-500/12 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200 backdrop-blur-sm">
                      {msg.error}
                    </div>
                  )}

                  {msg.content && (
                    <MarkdownRenderer content={msg.content} onOpenCode={onOpenCode} />
                  )}

                  {msg.sources && msg.sources.length > 0 && (
                    <div className="pt-2 border-t border-[#DFDCEB]/80 dark:border-[#2B2848]/80 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6D6985]">
                      <span className="font-medium text-[#3C3854] dark:text-[#C9C6E0]">
                        Sources:
                      </span>
                      {msg.sources.map((src, sIdx) => (
                        <a
                          key={`${src.url}-${sIdx}`}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#7C3AED] dark:text-[#A78BFA] hover:underline max-w-[220px] truncate"
                        >
                          <span className="truncate">
                            {src.title || src.url.replace(/^https?:\/\//, '')}
                          </span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}

                  {!msg.pending && (msg.content || msg.error) && (
                    <div className="pt-1 flex items-center gap-1 flex-wrap text-[#6D6985] dark:text-[#9D9AB5]">
                      {msg.content && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              copyToClipboard(msg.content);
                              onNotify('Copied reply');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] hover:bg-[#EAE8F5]/80 dark:hover:bg-[#19182E]/80 hover:text-[#171625] dark:hover:text-[#F1F0F8] transition-colors cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </button>
                          {voiceEnabled && (
                            <button
                              type="button"
                              onClick={() => onSpeak(msg.id, msg.content)}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] hover:bg-[#EAE8F5]/80 dark:hover:bg-[#19182E]/80 transition-colors cursor-pointer ${
                                speakingMsgId === msg.id
                                  ? 'text-[#7C3AED] dark:text-[#A78BFA]'
                                  : ''
                              }`}
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>{speakingMsgId === msg.id ? 'Stop' : 'Speak'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              const name = await exportContentAsFile(
                                'qholax_neo_note',
                                msg.content,
                                'pdf'
                              );
                              onNotify(`Exported ${name}`);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] hover:bg-[#EAE8F5]/80 dark:hover:bg-[#19182E]/80 hover:text-[#171625] dark:hover:text-[#F1F0F8] transition-colors cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const name = await exportContentAsFile(
                                'qholax_neo_card',
                                msg.content,
                                'png'
                              );
                              onNotify(`Exported ${name}`);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] hover:bg-[#EAE8F5]/80 dark:hover:bg-[#19182E]/80 hover:text-[#171625] dark:hover:text-[#F1F0F8] transition-colors cursor-pointer"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>PNG</span>
                          </button>
                        </>
                      )}
                      {index > 0 && messages[index - 1]?.role === 'user' && (
                        <button
                          type="button"
                          onClick={() => onRetry(msg.id, messages[index - 1].content)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] hover:bg-[#EAE8F5]/80 dark:hover:bg-[#19182E]/80 hover:text-[#171625] dark:hover:text-[#F1F0F8] transition-colors cursor-pointer"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                          <span>Retry</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteMessage(msg.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] hover:bg-rose-500/10 hover:text-rose-500 transition-colors cursor-pointer"
                        aria-label="Delete reply"
                        title="Delete reply"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </main>

      {showScrollBottom && (
        <button
          type="button"
          onClick={scrollToBottom}
          className="absolute bottom-4 right-5 w-9 h-9 rounded-full bg-white/95 dark:bg-[#18172B]/95 border border-[#D7D3E8] dark:border-[#323052] shadow-lg flex items-center justify-center text-[#5B21B6] dark:text-[#C4B5FD] hover:border-[#8B5CF6] transition-colors cursor-pointer z-20"
          aria-label="Scroll to latest message"
          title="Scroll to bottom"
        >
          <ArrowDown className="w-4 h-4" />
        </button>
      )}

      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxImg(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxImg(null)}
              className="absolute -top-10 right-0 p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              aria-label="Close image preview"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={`data:${lightboxImg.mimeType};base64,${lightboxImg.data}`}
              alt={lightboxImg.name}
              className="max-w-full max-h-[82vh] rounded-xl object-contain shadow-2xl"
            />
            <div className="mt-2 text-center text-xs text-white/80 font-mono">
              {lightboxImg.name}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
