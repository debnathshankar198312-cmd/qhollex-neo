import { useMemo, useState } from 'react';
import { Copy, RefreshCw, Wrench, X } from 'lucide-react';
import { copyToClipboard } from '../lib/exporters';
import { computeLineDiff } from '../lib/workspaceTools';
import { StudioAiTools } from './StudioAiTools';

interface DevStudioModalProps {
  open: boolean;
  onClose: () => void;
  workspaceFiles?: Record<string, string>;
  onNotify: (msg: string) => void;
}

type StudioTab =
  | 'tts'
  | 'transcribe'
  | 'embed'
  | 'json'
  | 'regex'
  | 'diff'
  | 'encode'
  | 'hash'
  | 'counter';

export function DevStudioModal({ open, onClose, workspaceFiles = {}, onNotify }: DevStudioModalProps) {
  const [tab, setTab] = useState<StudioTab>('json');

  const [jsonInput, setJsonInput] = useState('{\n  "app": "Qholax Neo",\n  "modes": ["chat", "code"]\n}');
  const [jsonOutput, setJsonOutput] = useState('');
  const [jsonError, setJsonError] = useState('');

  const [regexPat, setRegexPat] = useState('\\b[A-Z][a-z]+\\b');
  const [regexFlags, setRegexFlags] = useState('g');
  const [regexText, setRegexText] = useState('Qholax Neo runs Chat mode and Code mode smoothly.');

  const [diffA, setDiffA] = useState('subtotal = sum(item["price"] * item["qty"] for item in items)\ntotal = subtotal - discount_pct');
  const [diffB, setDiffB] = useState('subtotal = sum(item["price"] * item["qty"] for item in items)\ntotal = subtotal * (1 - discount_pct / 100)');

  const [encInput, setEncInput] = useState('');
  const [encOutput, setEncOutput] = useState('');

  const [hashInput, setHashInput] = useState('Qholax Neo');
  const [sha256, setSha256] = useState('');
  const [sha512, setSha512] = useState('');
  const [uuids, setUuids] = useState<string[]>(() => [
    typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'uuid-ready',
  ]);

  const [countText, setCountText] = useState('');

  const fileNames = useMemo(() => Object.keys(workspaceFiles).sort(), [workspaceFiles]);

  const regexMatches = useMemo(() => {
    if (!regexPat) return { error: '', matches: [] as string[] };
    try {
      const safeFlags = regexFlags.replace(/[^gimsuy]/g, '');
      const globalFlags = safeFlags.includes('g') ? safeFlags : `${safeFlags}g`;
      const re = new RegExp(regexPat, globalFlags);
      const matches: string[] = [];
      let m: RegExpExecArray | null;
      let guard = 0;
      while ((m = re.exec(regexText)) !== null && guard < 100) {
        guard++;
        matches.push(m[0]);
        if (m[0].length === 0) re.lastIndex++;
      }
      return { error: '', matches };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Invalid regex', matches: [] as string[] };
    }
  }, [regexPat, regexFlags, regexText]);

  const diffResult = useMemo(() => {
    const rows = computeLineDiff(diffA, diffB);
    const added = rows.filter((r) => r.type === 'add').length;
    const removed = rows.filter((r) => r.type === 'del').length;
    return { rows, added, removed };
  }, [diffA, diffB]);

  const counts = useMemo(() => {
    const words = countText.trim() ? countText.trim().split(/\s+/).length : 0;
    const chars = countText.length;
    const lines = countText ? countText.split('\n').length : 0;
    const estTokens = Math.ceil(chars / 4);
    return { words, chars, lines, estTokens };
  }, [countText]);

  if (!open) return null;

  const formatJson = (spaces: number) => {
    try {
      const parsed = JSON.parse(jsonInput);
      const out = JSON.stringify(parsed, null, spaces);
      setJsonOutput(out);
      setJsonError('');
    } catch (err) {
      setJsonOutput('');
      setJsonError(err instanceof Error ? err.message : 'Invalid JSON');
    }
  };

  const runEncode = (mode: 'b64e' | 'b64d' | 'urle' | 'urld' | 'jwt') => {
    try {
      if (mode === 'b64e') {
        const bytes = new TextEncoder().encode(encInput);
        let bin = '';
        bytes.forEach((b) => { bin += String.fromCharCode(b); });
        setEncOutput(btoa(bin));
      } else if (mode === 'b64d') {
        const bin = atob(encInput.trim());
        const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        setEncOutput(new TextDecoder().decode(bytes));
      } else if (mode === 'urle') {
        setEncOutput(encodeURIComponent(encInput));
      } else if (mode === 'urld') {
        setEncOutput(decodeURIComponent(encInput));
      } else if (mode === 'jwt') {
        const parts = encInput.trim().split('.');
        if (parts.length < 2) throw new Error('Expected a 3-part JWT string.');
        const decodePart = (p: string) => {
          const pad = p.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(p.length / 4) * 4, '=');
          return JSON.parse(atob(pad));
        };
        setEncOutput(JSON.stringify({ header: decodePart(parts[0]), payload: decodePart(parts[1]) }, null, 2));
      }
    } catch (err) {
      setEncOutput(`Error: ${err instanceof Error ? err.message : 'Conversion failed'}`);
    }
  };

  const computeHashes = async () => {
    try {
      const bytes = new TextEncoder().encode(hashInput);
      const toHex = (buf: ArrayBuffer) =>
        Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      const [h256, h512] = await Promise.all([
        crypto.subtle.digest('SHA-256', bytes),
        crypto.subtle.digest('SHA-512', bytes),
      ]);
      setSha256(toHex(h256));
      setSha512(toHex(h512));
      onNotify('Computed SHA-256 & SHA-512 digests');
    } catch {
      onNotify('Hashing unavailable in this browser context');
    }
  };

  const generateUuids = (count: number) => {
    const next = Array.from({ length: count }, () =>
      crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`
    );
    setUuids(next);
  };

  const tabs: Array<{ id: StudioTab; label: string }> = [
    { id: 'tts', label: 'Voice (TTS)' },
    { id: 'transcribe', label: 'Transcribe' },
    { id: 'embed', label: 'Embeddings' },
    { id: 'json', label: 'JSON' },
    { id: 'regex', label: 'Regex' },
    { id: 'diff', label: 'Diff' },
    { id: 'encode', label: 'Encode / JWT' },
    { id: 'hash', label: 'Hash & UUID' },
    { id: 'counter', label: 'Counter' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05060F]/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-xl bg-white dark:bg-[#0E0E1A]/95 border border-[#DFDCEB] dark:border-[#2B2848] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#DFDCEB] dark:border-[#1F1E36] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Wrench className="w-4 h-4 text-[#7C3AED] dark:text-[#A78BFA]" />
            <h2 className="font-display font-semibold text-sm text-[#171625] dark:text-[#F1F0F8]">
              Developer Studio
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#6D6985] hover:bg-[#EAE8F5] dark:hover:bg-[#1D1B33] transition-colors cursor-pointer"
            aria-label="Close Developer Studio"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2 border-b border-[#DFDCEB] dark:border-[#1F1E36] bg-[#F5F4FB] dark:bg-[#0B0B14] flex items-center gap-1 overflow-x-auto shrink-0">
          {tabs.map((t) => (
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

        <div className="flex-1 overflow-y-auto p-5 text-xs space-y-3">
          {(tab === 'tts' || tab === 'transcribe' || tab === 'embed') && (
            <StudioAiTools mode={tab} onNotify={onNotify} />
          )}

          {tab === 'json' && (
            <>
              <textarea
                rows={7}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                spellCheck={false}
                className="w-full p-3 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] font-mono text-xs focus:outline-none focus:border-[#8B5CF6]"
              />
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => formatJson(2)}
                  className="px-3 py-1.5 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-medium cursor-pointer"
                >
                  Prettify
                </button>
                <button
                  type="button"
                  onClick={() => formatJson(0)}
                  className="px-3 py-1.5 rounded-md bg-[#EAE8F5] dark:bg-[#19182E] hover:bg-[#DDD9F0] dark:hover:bg-[#242240] font-medium cursor-pointer"
                >
                  Minify
                </button>
                {jsonOutput && (
                  <button
                    type="button"
                    onClick={() => {
                      copyToClipboard(jsonOutput);
                      onNotify('Copied JSON output');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#EAE8F5] dark:bg-[#19182E] hover:bg-[#DDD9F0] dark:hover:bg-[#242240] font-medium cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </button>
                )}
                {jsonError && <span className="text-rose-500 font-medium">{jsonError}</span>}
              </div>
              {jsonOutput && (
                <pre className="p-3.5 rounded-lg bg-[#0B0B14] text-[#ECEBF6] border border-[#1F1E36] font-mono text-xs overflow-auto max-h-56">
                  {jsonOutput}
                </pre>
              )}
            </>
          )}

          {tab === 'regex' && (
            <>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={regexPat}
                  onChange={(e) => setRegexPat(e.target.value)}
                  placeholder="Pattern"
                  className="flex-1 px-3 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] font-mono focus:outline-none focus:border-[#8B5CF6]"
                />
                <input
                  type="text"
                  value={regexFlags}
                  onChange={(e) => setRegexFlags(e.target.value)}
                  placeholder="Flags"
                  className="w-20 px-3 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] font-mono text-center focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>
              <textarea
                rows={4}
                value={regexText}
                onChange={(e) => setRegexText(e.target.value)}
                className="w-full p-3 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] font-mono focus:outline-none focus:border-[#8B5CF6]"
              />
              <div className="p-3.5 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848]">
                {regexMatches.error ? (
                  <p className="text-rose-500">{regexMatches.error}</p>
                ) : (
                  <div className="space-y-1.5">
                    <div className="text-[#6D6985] tabular-nums">
                      {regexMatches.matches.length} match{regexMatches.matches.length === 1 ? '' : 'es'}
                    </div>
                    <div className="font-mono text-[#1D1B2F] dark:text-[#DDD9F0] break-words">
                      {regexMatches.matches.length > 0 ? regexMatches.matches.join(' · ') : 'No matches found.'}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'diff' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[#6D6985] font-medium">Original</label>
                    {fileNames.length > 0 && (
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value && e.target.value in workspaceFiles) {
                            setDiffA(workspaceFiles[e.target.value]);
                          }
                        }}
                        className="rounded bg-[#EAE8F5] dark:bg-[#19182E] border border-[#DFDCEB] dark:border-[#2B2848] px-1.5 py-0.5 text-[10.5px] font-mono focus:outline-none"
                        aria-label="Load original from workspace"
                      >
                        <option value="">Load file...</option>
                        {fileNames.map((f) => (
                          <option key={f} value={f}>{f}</option>
                        ))}
                      </select>
                    )}
                  </div>
                  <textarea
                    rows={5}
                    value={diffA}
                    onChange={(e) => setDiffA(e.target.value)}
                    spellCheck={false}
                    className="w-full p-2.5 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] font-mono text-[11.5px] focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[#6D6985] font-medium">Updated</label>
                    {fileNames.length > 0 && (
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value && e.target.value in workspaceFiles) {
                            setDiffB(workspaceFiles[e.target.value]);
                          }
                        }}
                        className="rounded bg-[#EAE8F5] dark:bg-[#19182E] border border-[#DFDCEB] dark:border-[#2B2848] px-1.5 py-0.5 text-[10.5px] font-mono focus:outline-none"
                        aria-label="Load updated from workspace"
                      >
                        <option value="">Load file...</option>
                        {fileNames.map((f) => (
                          <option key={f} value={f}>{f}</option>
                        ))}
                      </select>
                    )}
                  </div>
                  <textarea
                    rows={5}
                    value={diffB}
                    onChange={(e) => setDiffB(e.target.value)}
                    spellCheck={false}
                    className="w-full p-2.5 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] font-mono text-[11.5px] focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
              </div>
              <div className="text-[11px] text-[#6D6985] tabular-nums">
                <span className="text-emerald-600 dark:text-emerald-400 font-mono">+{diffResult.added}</span> added ·{' '}
                <span className="text-rose-600 dark:text-rose-400 font-mono">-{diffResult.removed}</span> removed
              </div>
              <div className="rounded-lg border border-[#DFDCEB] dark:border-[#2B2848] bg-[#F5F4FB] dark:bg-[#121124] overflow-auto max-h-60 font-mono text-[11.5px]">
                {diffResult.rows.map((row, i) => (
                  <div
                    key={i}
                    className={`px-3 py-1 flex gap-3 ${
                      row.type === 'add'
                        ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                        : row.type === 'del'
                          ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                          : 'text-[#55526B] dark:text-[#9D9AB5]'
                    }`}
                  >
                    <span className="w-6 text-right opacity-50 select-none tabular-nums">
                      {row.rightLine ?? row.leftLine ?? ''}
                    </span>
                    <span className="whitespace-pre-wrap break-all">
                      {row.type === 'add' ? '+ ' : row.type === 'del' ? '- ' : '  '}
                      {row.text}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'encode' && (
            <>
              <textarea
                rows={4}
                value={encInput}
                onChange={(e) => setEncInput(e.target.value)}
                placeholder="Paste text, Base64, URL string, or JWT..."
                className="w-full p-3 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] font-mono focus:outline-none focus:border-[#8B5CF6]"
              />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => runEncode('b64e')} className="px-3 py-1.5 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-medium cursor-pointer">Base64 Encode</button>
                <button type="button" onClick={() => runEncode('b64d')} className="px-3 py-1.5 rounded-md bg-[#EAE8F5] dark:bg-[#19182E] hover:bg-[#DDD9F0] dark:hover:bg-[#242240] font-medium cursor-pointer">Base64 Decode</button>
                <button type="button" onClick={() => runEncode('urle')} className="px-3 py-1.5 rounded-md bg-[#EAE8F5] dark:bg-[#19182E] hover:bg-[#DDD9F0] dark:hover:bg-[#242240] font-medium cursor-pointer">URL Encode</button>
                <button type="button" onClick={() => runEncode('urld')} className="px-3 py-1.5 rounded-md bg-[#EAE8F5] dark:bg-[#19182E] hover:bg-[#DDD9F0] dark:hover:bg-[#242240] font-medium cursor-pointer">URL Decode</button>
                <button type="button" onClick={() => runEncode('jwt')} className="px-3 py-1.5 rounded-md bg-[#EAE8F5] dark:bg-[#19182E] hover:bg-[#DDD9F0] dark:hover:bg-[#242240] font-medium cursor-pointer">Inspect JWT</button>
              </div>
              <textarea
                rows={5}
                readOnly
                value={encOutput}
                placeholder="Result appears here..."
                className="w-full p-3 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] font-mono text-[#1D1B2F] dark:text-[#DDD9F0]"
              />
            </>
          )}

          {tab === 'hash' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="block font-medium text-[#3C3854] dark:text-[#C9C6E0]">
                  Cryptographic Digest (Web Crypto API)
                </label>
                <textarea
                  rows={3}
                  value={hashInput}
                  onChange={(e) => setHashInput(e.target.value)}
                  placeholder="Enter text to hash..."
                  className="w-full p-3 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] font-mono focus:outline-none focus:border-[#8B5CF6]"
                />
                <button
                  type="button"
                  onClick={() => void computeHashes()}
                  className="px-3.5 py-1.5 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-medium cursor-pointer"
                >
                  Compute SHA-256 &amp; SHA-512
                </button>
                {sha256 && (
                  <div className="space-y-2 pt-1">
                    <div className="p-2.5 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] space-y-1">
                      <div className="flex items-center justify-between text-[10.5px] text-[#6D6985]">
                        <span>SHA-256</span>
                        <button
                          type="button"
                          onClick={() => { copyToClipboard(sha256); onNotify('Copied SHA-256'); }}
                          className="inline-flex items-center gap-1 hover:text-[#7C3AED] cursor-pointer"
                        >
                          <Copy className="w-3 h-3" /> Copy
                        </button>
                      </div>
                      <div className="font-mono text-[11px] break-all text-[#171625] dark:text-[#ECEBF6]">{sha256}</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] space-y-1">
                      <div className="flex items-center justify-between text-[10.5px] text-[#6D6985]">
                        <span>SHA-512</span>
                        <button
                          type="button"
                          onClick={() => { copyToClipboard(sha512); onNotify('Copied SHA-512'); }}
                          className="inline-flex items-center gap-1 hover:text-[#7C3AED] cursor-pointer"
                        >
                          <Copy className="w-3 h-3" /> Copy
                        </button>
                      </div>
                      <div className="font-mono text-[11px] break-all text-[#171625] dark:text-[#ECEBF6]">{sha512}</div>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[#DFDCEB] dark:border-[#1F1E36] space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-medium text-[#3C3854] dark:text-[#C9C6E0]">UUID v4 Generator</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => generateUuids(1)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EAE8F5] dark:bg-[#19182E] hover:bg-[#DDD9F0] dark:hover:bg-[#242240] font-medium cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" /> 1 UUID
                    </button>
                    <button
                      type="button"
                      onClick={() => generateUuids(5)}
                      className="px-2.5 py-1 rounded-md bg-[#EAE8F5] dark:bg-[#19182E] hover:bg-[#DDD9F0] dark:hover:bg-[#242240] font-medium cursor-pointer"
                    >
                      5 UUIDs
                    </button>
                    <button
                      type="button"
                      onClick={() => { copyToClipboard(uuids.join('\n')); onNotify('Copied UUIDs'); }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-medium cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> Copy
                    </button>
                  </div>
                </div>
                <pre className="p-3 rounded-lg bg-[#0B0B14] text-[#ECEBF6] border border-[#1F1E36] font-mono text-[11.5px] overflow-x-auto">
                  {uuids.join('\n')}
                </pre>
              </div>
            </div>
          )}

          {tab === 'counter' && (
            <>
              <textarea
                rows={6}
                value={countText}
                onChange={(e) => setCountText(e.target.value)}
                placeholder="Paste prose or source code to inspect size and estimated token count..."
                className="w-full p-3 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] focus:outline-none focus:border-[#8B5CF6]"
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                {[
                  { label: 'Words', value: counts.words },
                  { label: 'Characters', value: counts.chars },
                  { label: 'Lines', value: counts.lines },
                  { label: 'Est. tokens', value: counts.estTokens },
                ].map((stat) => (
                  <div key={stat.label} className="p-3.5 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#1F1E36]">
                    <div className="text-[11px] text-[#6D6985]">{stat.label}</div>
                    <div className="text-xl font-display font-semibold mt-1 tabular-nums text-[#171625] dark:text-[#F1F0F8]">
                      {stat.value.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
