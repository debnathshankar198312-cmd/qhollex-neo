import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import { tokenizeCode, TOKEN_CLASS_MAP } from '../lib/syntaxHighlight';

interface MarkdownRendererProps {
  content: string;
  onOpenCode?: (code: string, lang: string) => void;
}

interface CodeBlockProps {
  lang: string;
  code: string;
  onOpenCode?: (code: string, lang: string) => void;
}

const EXT_MAP: Record<string, string> = {
  javascript: 'js',
  js: 'js',
  typescript: 'ts',
  ts: 'ts',
  tsx: 'tsx',
  jsx: 'jsx',
  python: 'py',
  py: 'py',
  html: 'html',
  svg: 'svg',
  css: 'css',
  json: 'json',
  sql: 'sql',
  markdown: 'md',
  md: 'md',
  bash: 'sh',
  sh: 'sh',
};

function CodeBlock({ lang, code, onOpenCode }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const tokens = useMemo(() => tokenizeCode(code, lang), [code, lang]);
  const lineCount = useMemo(() => code.split('\n').length, [code]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownload = () => {
    const ext = EXT_MAP[lang.toLowerCase()] || 'txt';
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `snippet.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="my-3 rounded-lg overflow-hidden border border-[#DFDCEB] dark:border-[#2B2848] bg-[#F7F6FC] dark:bg-[#0D0D1A]">
      <div className="px-3.5 py-2 bg-[#ECE9F6] dark:bg-[#161527] border-b border-[#DFDCEB] dark:border-[#25233F] flex items-center justify-between gap-2 text-xs text-[#5E5A76] dark:text-[#9D9AB5]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-mono font-medium text-[#171625] dark:text-[#E8E6F8]">
            {lang || 'text'}
          </span>
          <span className="font-mono text-[11px] tabular-nums opacity-75">
            {lineCount} {lineCount === 1 ? 'line' : 'lines'}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {onOpenCode && (
            <button
              type="button"
              onClick={() => onOpenCode(code, lang)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-[#DFDCEB] dark:hover:bg-white/10 hover:text-[#171625] dark:hover:text-white transition-colors cursor-pointer"
              title="Open snippet in live Code pane"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Open</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-[#DFDCEB] dark:hover:bg-white/10 hover:text-[#171625] dark:hover:text-white transition-colors cursor-pointer"
            title="Download snippet"
            aria-label="Download snippet"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-[#DFDCEB] dark:hover:bg-white/10 hover:text-[#171625] dark:hover:text-white transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#A78BFA]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[12.5px] leading-relaxed font-mono">
        <code>
          {tokens.map((tok, i) => (
            <span key={i} className={TOKEN_CLASS_MAP[tok.kind]}>
              {tok.text}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="px-1.5 py-0.5 rounded bg-[#EAE8F5] dark:bg-[#1E1F2E]/95 border border-[#D7D3E8] dark:border-[#323052] text-[#5B21B6] dark:text-[#E8E6F8] font-mono text-[0.86em]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-[#171625] dark:text-white">
          {renderInline(token.slice(2, -2), `${key}-b`)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
      if (linkMatch) {
        nodes.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#7C3AED] dark:text-[#A78BFA] underline underline-offset-2 hover:text-[#6D28D9] dark:hover:text-[#C4B5FD]"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        nodes.push(token);
      }
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

export function MarkdownRenderer({ content, onOpenCode }: MarkdownRendererProps) {
  const blocks: React.ReactNode[] = [];
  const fenceRegex = /```([\w+-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let blockKey = 0;

  const pushProse = (prose: string) => {
    const lines = prose.split('\n');
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      const heading = trimmed.match(/^(#{1,4})\s+(.*)$/);
      if (heading) {
        const level = heading[1].length;
        const text = heading[2];
        const cls =
          level === 1
            ? 'text-lg font-display font-semibold mt-4 mb-2 text-[#171625] dark:text-white'
            : level === 2
              ? 'text-base font-display font-semibold mt-4 mb-1.5 text-[#171625] dark:text-white'
              : 'text-sm font-display font-semibold mt-3 mb-1 text-[#171625] dark:text-[#F1F0F8]';
        blocks.push(
          <div key={`b-${blockKey++}`} className={cls}>
            {renderInline(text, `h-${blockKey}`)}
          </div>
        );
        i++;
        continue;
      }

      if (/^---+$/.test(trimmed)) {
        blocks.push(<hr key={`b-${blockKey++}`} className="my-3 border-[#DFDCEB] dark:border-[#2B2848]" />);
        i++;
        continue;
      }

      if (trimmed.startsWith('>')) {
        const quoteLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i++;
        }
        blocks.push(
          <blockquote
            key={`b-${blockKey++}`}
            className="my-2.5 px-3.5 py-2.5 rounded-lg bg-[#EFEDF8]/85 dark:bg-[#17162B]/80 border border-[#D7D3E8] dark:border-[#2E2A52] text-[#3C3854] dark:text-[#DCD9EE] text-[13.5px]"
          >
            {quoteLines.map((ql, qIdx) => (
              <p key={qIdx}>{renderInline(ql, `q-${blockKey}-${qIdx}`)}</p>
            ))}
          </blockquote>
        );
        continue;
      }

      if (trimmed.includes('|') && i + 1 < lines.length && /^\|?[\s:-]+\|[\s|:-]+\|?$/.test(lines[i + 1].trim())) {
        const parseRow = (r: string) =>
          r
            .trim()
            .replace(/^\||\|$/g, '')
            .split('|')
            .map((cell) => cell.trim());
        const headers = parseRow(line);
        i += 2;
        const rows: string[][] = [];
        while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim().length > 0) {
          rows.push(parseRow(lines[i]));
          i++;
        }
        blocks.push(
          <div key={`b-${blockKey++}`} className="my-3 overflow-x-auto rounded-lg border border-[#DFDCEB] dark:border-[#2B2848]">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead className="bg-[#EFEDF8] dark:bg-[#161527] text-[#171625] dark:text-[#F1F0F8]">
                <tr>
                  {headers.map((h, hIdx) => (
                    <th key={hIdx} className="px-3 py-2 font-semibold border-b border-[#DFDCEB] dark:border-[#2B2848]">
                      {renderInline(h, `th-${blockKey}-${hIdx}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, rIdx) => (
                  <tr key={rIdx} className="border-b last:border-b-0 border-[#DFDCEB] dark:border-[#1F1E36]">
                    {r.map((cell, cIdx) => (
                      <td key={cIdx} className="px-3 py-2 text-[#3C3854] dark:text-[#C9C6E0]">
                        {renderInline(cell, `td-${blockKey}-${rIdx}-${cIdx}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }

      if (/^[-*]\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
          i++;
        }
        blocks.push(
          <ul key={`b-${blockKey++}`} className="my-2 pl-5 list-disc space-y-1 text-[#221F36] dark:text-[#ECEBF6]">
            {items.map((item, idx) => (
              <li key={idx}>{renderInline(item, `ul-${blockKey}-${idx}`)}</li>
            ))}
          </ul>
        );
        continue;
      }

      if (/^\d+\.\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
          i++;
        }
        blocks.push(
          <ol key={`b-${blockKey++}`} className="my-2 pl-5 list-decimal space-y-1 text-[#221F36] dark:text-[#ECEBF6]">
            {items.map((item, idx) => (
              <li key={idx}>{renderInline(item, `ol-${blockKey}-${idx}`)}</li>
            ))}
          </ol>
        );
        continue;
      }

      const pLines: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        !/^(#{1,4}\s+|[-*]\s+|\d+\.\s+|>\s?|---+$)/.test(lines[i].trim())
      ) {
        pLines.push(lines[i]);
        i++;
      }
      blocks.push(
        <p key={`b-${blockKey++}`} className="my-2 leading-relaxed text-[#221F36] dark:text-[#ECEBF6]">
          {renderInline(pLines.join(' '), `p-${blockKey}`)}
        </p>
      );
    }
  };

  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      pushProse(content.slice(lastIndex, match.index));
    }
    const lang = match[1] || 'text';
    const code = match[2].replace(/\n$/, '');
    blocks.push(
      <CodeBlock key={`code-${blockKey++}`} lang={lang} code={code} onOpenCode={onOpenCode} />
    );
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < content.length) {
    pushProse(content.slice(lastIndex));
  }

  return <div className="space-y-0.5 text-[14.5px] leading-relaxed">{blocks}</div>;
}
