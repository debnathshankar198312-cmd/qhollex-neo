export type TokenKind =
  | 'plain'
  | 'keyword'
  | 'string'
  | 'comment'
  | 'number'
  | 'tag'
  | 'attr'
  | 'type'
  | 'func'
  | 'punct';

export interface HighlightToken {
  text: string;
  kind: TokenKind;
}

const JS_KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'do',
  'switch', 'case', 'break', 'continue', 'try', 'catch', 'finally', 'throw', 'new',
  'class', 'extends', 'implements', 'interface', 'type', 'enum', 'import', 'export',
  'from', 'default', 'async', 'await', 'of', 'in', 'typeof', 'instanceof', 'void',
  'true', 'false', 'null', 'undefined', 'this', 'super', 'as', 'readonly', 'keyof',
]);

const PY_KEYWORDS = new Set([
  'def', 'class', 'return', 'if', 'elif', 'else', 'for', 'while', 'break', 'continue',
  'try', 'except', 'finally', 'raise', 'import', 'from', 'as', 'with', 'pass', 'yield',
  'lambda', 'and', 'or', 'not', 'in', 'is', 'None', 'True', 'False', 'assert', 'global',
  'nonlocal', 'async', 'await',
]);

const SQL_KEYWORDS = new Set([
  'SELECT', 'FROM', 'WHERE', 'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'ON', 'AS',
  'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE', 'TABLE', 'DROP',
  'ALTER', 'INDEX', 'AND', 'OR', 'NOT', 'NULL', 'ORDER', 'BY', 'GROUP', 'HAVING',
  'LIMIT', 'OFFSET', 'DISTINCT', 'PRIMARY', 'KEY', 'FOREIGN', 'REFERENCES', 'TRUE', 'FALSE',
]);

export function normalizeHighlightLang(lang?: string): string {
  const clean = (lang || '').toLowerCase().trim();
  if (clean === 'js' || clean === 'javascript' || clean === 'mjs' || clean === 'cjs') return 'js';
  if (clean === 'ts' || clean === 'typescript' || clean === 'tsx' || clean === 'jsx') return 'ts';
  if (clean === 'py' || clean === 'python') return 'py';
  if (clean === 'html' || clean === 'htm' || clean === 'xml' || clean === 'svg') return 'html';
  if (clean === 'css' || clean === 'scss') return 'css';
  if (clean === 'json') return 'json';
  if (clean === 'md' || clean === 'markdown') return 'md';
  if (clean === 'sql') return 'sql';
  if (clean === 'sh' || clean === 'bash' || clean === 'shell' || clean === 'zsh') return 'sh';
  return 'text';
}

function pushToken(out: HighlightToken[], text: string, kind: TokenKind) {
  if (!text) return;
  const prev = out[out.length - 1];
  if (prev && prev.kind === kind) {
    prev.text += text;
  } else {
    out.push({ text, kind });
  }
}

function tokenizeMarkup(code: string): HighlightToken[] {
  const out: HighlightToken[] = [];
  let i = 0;
  const n = code.length;

  while (i < n) {
    if (code.startsWith('<!--', i)) {
      const end = code.indexOf('-->', i + 4);
      const sliceEnd = end === -1 ? n : end + 3;
      pushToken(out, code.slice(i, sliceEnd), 'comment');
      i = sliceEnd;
      continue;
    }

    if (code[i] === '<') {
      const tagEnd = code.indexOf('>', i + 1);
      if (tagEnd === -1) {
        pushToken(out, code.slice(i), 'plain');
        break;
      }
      const rawTag = code.slice(i, tagEnd + 1);
      const m = rawTag.match(/^(<\/?)([a-zA-Z0-9:_-]+)([\s\S]*?)(\/?>)$/);
      if (!m) {
        pushToken(out, rawTag, 'tag');
      } else {
        pushToken(out, m[1], 'punct');
        pushToken(out, m[2], 'tag');
        const attrs = m[3];
        let j = 0;
        while (j < attrs.length) {
          if (attrs[j] === '"' || attrs[j] === "'") {
            const q = attrs[j];
            let k = j + 1;
            while (k < attrs.length && attrs[k] !== q) k++;
            pushToken(out, attrs.slice(j, Math.min(k + 1, attrs.length)), 'string');
            j = k + 1;
          } else if (/[a-zA-Z_:@-]/.test(attrs[j])) {
            let k = j + 1;
            while (k < attrs.length && /[a-zA-Z0-9_:.-]/.test(attrs[k])) k++;
            pushToken(out, attrs.slice(j, k), 'attr');
            j = k;
          } else if (attrs[j] === '=') {
            pushToken(out, '=', 'punct');
            j++;
          } else {
            pushToken(out, attrs[j], 'plain');
            j++;
          }
        }
        pushToken(out, m[4], 'punct');
      }
      i = tagEnd + 1;
      continue;
    }

    const nextLt = code.indexOf('<', i);
    const end = nextLt === -1 ? n : nextLt;
    pushToken(out, code.slice(i, end), 'plain');
    i = end;
  }

  return out;
}

function tokenizeMarkdown(code: string): HighlightToken[] {
  const out: HighlightToken[] = [];
  const lines = code.split('\n');
  lines.forEach((line, idx) => {
    if (/^#{1,6}\s/.test(line)) {
      pushToken(out, line, 'keyword');
    } else if (/^\s*```/.test(line)) {
      pushToken(out, line, 'comment');
    } else if (/^\s*>\s?/.test(line)) {
      pushToken(out, line, 'type');
    } else if (/^\s*[-*+]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
      const m = line.match(/^(\s*(?:[-*+]|\d+\.)\s+)(.*)$/);
      if (m) {
        pushToken(out, m[1], 'punct');
        pushToken(out, m[2], 'plain');
      } else {
        pushToken(out, line, 'plain');
      }
    } else {
      pushToken(out, line, 'plain');
    }
    if (idx < lines.length - 1) pushToken(out, '\n', 'plain');
  });
  return out;
}

function tokenizeJson(code: string): HighlightToken[] {
  const out: HighlightToken[] = [];
  let i = 0;
  const n = code.length;
  while (i < n) {
    const ch = code[i];
    if (ch === '"') {
      let j = i + 1;
      while (j < n) {
        if (code[j] === '\\') {
          j += 2;
          continue;
        }
        if (code[j] === '"') {
          j++;
          break;
        }
        j++;
      }
      const str = code.slice(i, j);
      let look = j;
      while (look < n && (code[look] === ' ' || code[look] === '\t')) look++;
      pushToken(out, str, code[look] === ':' ? 'attr' : 'string');
      i = j;
    } else if (/[-\d]/.test(ch) && /^-?\d/.test(code.slice(i))) {
      const m = code.slice(i).match(/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/);
      if (m) {
        pushToken(out, m[0], 'number');
        i += m[0].length;
      } else {
        pushToken(out, ch, 'punct');
        i++;
      }
    } else if (/[a-zA-Z]/.test(ch)) {
      const m = code.slice(i).match(/^[a-zA-Z]+/);
      const word = m ? m[0] : ch;
      if (word === 'true' || word === 'false' || word === 'null') {
        pushToken(out, word, 'keyword');
      } else {
        pushToken(out, word, 'plain');
      }
      i += word.length;
    } else if ('{}[]:,'.includes(ch)) {
      pushToken(out, ch, 'punct');
      i++;
    } else {
      pushToken(out, ch, 'plain');
      i++;
    }
  }
  return out;
}

export function tokenizeCode(code: string, lang?: string): HighlightToken[] {
  if (!code) return [];
  const norm = normalizeHighlightLang(lang);
  if (norm === 'text') return [{ text: code, kind: 'plain' }];
  if (norm === 'html') return tokenizeMarkup(code);
  if (norm === 'md') return tokenizeMarkdown(code);
  if (norm === 'json') return tokenizeJson(code);

  const out: HighlightToken[] = [];
  const n = code.length;
  let i = 0;

  const isPy = norm === 'py';
  const isCss = norm === 'css';
  const isSql = norm === 'sql';
  const isSh = norm === 'sh';
  const kwSet = isPy ? PY_KEYWORDS : isSql ? SQL_KEYWORDS : JS_KEYWORDS;

  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];

    // Comments
    if ((isPy || isSh) && ch === '#') {
      const end = code.indexOf('\n', i);
      const sliceEnd = end === -1 ? n : end;
      pushToken(out, code.slice(i, sliceEnd), 'comment');
      i = sliceEnd;
      continue;
    }
    if (isSql && ch === '-' && next === '-') {
      const end = code.indexOf('\n', i);
      const sliceEnd = end === -1 ? n : end;
      pushToken(out, code.slice(i, sliceEnd), 'comment');
      i = sliceEnd;
      continue;
    }
    if (!isPy && !isSh && !isSql && ch === '/' && next === '/') {
      const end = code.indexOf('\n', i);
      const sliceEnd = end === -1 ? n : end;
      pushToken(out, code.slice(i, sliceEnd), 'comment');
      i = sliceEnd;
      continue;
    }
    if (!isPy && !isSh && ch === '/' && next === '*') {
      const end = code.indexOf('*/', i + 2);
      const sliceEnd = end === -1 ? n : end + 2;
      pushToken(out, code.slice(i, sliceEnd), 'comment');
      i = sliceEnd;
      continue;
    }

    // Python triple-quoted strings
    if (isPy && (code.startsWith('"""', i) || code.startsWith("'''", i))) {
      const q = code.slice(i, i + 3);
      const end = code.indexOf(q, i + 3);
      const sliceEnd = end === -1 ? n : end + 3;
      pushToken(out, code.slice(i, sliceEnd), 'string');
      i = sliceEnd;
      continue;
    }

    // Quoted strings / template literals
    if (ch === '"' || ch === "'" || (!isPy && !isCss && !isSql && ch === '`')) {
      const q = ch;
      let j = i + 1;
      while (j < n) {
        if (code[j] === '\\') {
          j += 2;
          continue;
        }
        if (code[j] === q) {
          j++;
          break;
        }
        if (q !== '`' && code[j] === '\n') break;
        j++;
      }
      pushToken(out, code.slice(i, j), 'string');
      i = j;
      continue;
    }

    // CSS hex colors or @rules
    if (isCss && ch === '#' && /[0-9a-fA-F]/.test(next || '')) {
      const m = code.slice(i).match(/^#[0-9a-fA-F]{3,8}/);
      if (m) {
        pushToken(out, m[0], 'number');
        i += m[0].length;
        continue;
      }
    }
    if ((isCss || isPy) && ch === '@') {
      const m = code.slice(i).match(/^@[a-zA-Z_-]+/);
      if (m) {
        pushToken(out, m[0], 'type');
        i += m[0].length;
        continue;
      }
    }

    // Numbers
    if (/\d/.test(ch)) {
      const m = code.slice(i).match(/^(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:px|rem|em|vh|vw|%|s|ms)?)/);
      if (m) {
        pushToken(out, m[0], 'number');
        i += m[0].length;
        continue;
      }
    }

    // Identifiers & keywords
    if (/[a-zA-Z_$]/.test(ch)) {
      const m = code.slice(i).match(/^[a-zA-Z_$][a-zA-Z0-9_$-]*/);
      const word = isCss ? (m ? m[0] : ch) : (code.slice(i).match(/^[a-zA-Z_$][a-zA-Z0-9_$]*/)?.[0] || ch);
      const afterIdx = i + word.length;
      if (isCss) {
        let look = afterIdx;
        while (look < n && code[look] === ' ') look++;
        if (code[look] === ':') {
          pushToken(out, word, 'attr');
        } else {
          pushToken(out, word, 'plain');
        }
      } else if (isSql ? kwSet.has(word.toUpperCase()) : kwSet.has(word)) {
        pushToken(out, word, 'keyword');
      } else if (code[afterIdx] === '(') {
        pushToken(out, word, 'func');
      } else if (!isSh && /^[A-Z][a-zA-Z0-9]+$/.test(word)) {
        pushToken(out, word, 'type');
      } else {
        pushToken(out, word, 'plain');
      }
      i = afterIdx;
      continue;
    }

    // Punctuation / operators
    if ('{}[]().,;:+-*/%=<>!&|?~^'.includes(ch)) {
      pushToken(out, ch, 'punct');
      i++;
      continue;
    }

    pushToken(out, ch, 'plain');
    i++;
  }

  return out;
}

export const TOKEN_CLASS_MAP: Record<TokenKind, string> = {
  plain: 'text-[#1F2335] dark:text-[#E5E3F5]',
  keyword: 'text-[#6D28D9] dark:text-[#C4B5FD] font-medium',
  string: 'text-[#047857] dark:text-[#6EE7B7]',
  comment: 'text-[#64748B] dark:text-[#78749B] italic',
  number: 'text-[#B45309] dark:text-[#FCD34D]',
  tag: 'text-[#BE123C] dark:text-[#FDA4AF]',
  attr: 'text-[#0369A1] dark:text-[#7DD3FC]',
  type: 'text-[#0F766E] dark:text-[#5EEAD4]',
  func: 'text-[#4338CA] dark:text-[#93C5FD]',
  punct: 'text-[#6B6688] dark:text-[#8E89B0]',
};
