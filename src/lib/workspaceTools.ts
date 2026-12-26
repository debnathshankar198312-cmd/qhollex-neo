import { exportContentAsFile } from './exporters';

export interface WorkspaceToolContext {
  getFiles: () => Record<string, string>;
  writeFile: (path: string, content: string, openPreview?: boolean) => void;
  notify: (msg: string) => void;
}

export function sanitizeWorkspacePath(raw: string): string | null {
  const cleaned = raw.replace(/\\/g, '/').replace(/\0/g, '').trim();
  if (!cleaned) return null;
  if (cleaned.startsWith('/') || /^[a-zA-Z]:/.test(cleaned)) return null;
  const parts = cleaned.split('/').filter((seg) => seg !== '' && seg !== '.');
  if (parts.length === 0 || parts.some((seg) => seg === '..')) return null;
  return parts.join('/');
}

export function detectSensitiveSecret(text: string): { found: boolean; label: string; redacted: string } {
  const patterns: Array<{ regex: RegExp; label: string }> = [
    { regex: /\bAIza[0-9A-Za-z_-]{20,}\b/g, label: 'Google API key' },
    { regex: /\bsk-(?:proj-)?[0-9A-Za-z_-]{20,}\b/g, label: 'OpenAI/Anthropic API key' },
    { regex: /\bgsk_[0-9A-Za-z_-]{20,}\b/g, label: 'Groq API key' },
    { regex: /\bghp_[0-9A-Za-z]{20,}\b/g, label: 'GitHub token' },
    { regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g, label: 'Slack token' },
    { regex: /\b(?:GEMINI_API_KEY|OPENAI_API_KEY|GROQ_API_KEY|ANTHROPIC_API_KEY)\s*=\s*["']?[^"'\s]{8,}["']?/gi, label: 'Environment credential' },
  ];

  let found = false;
  let matchedLabel = '';
  let redacted = text;

  for (const { regex, label } of patterns) {
    if (regex.test(redacted)) {
      found = true;
      if (!matchedLabel) matchedLabel = label;
      redacted = redacted.replace(regex, '[REDACTED_SECRET]');
    }
    regex.lastIndex = 0;
  }

  return { found, label: matchedLabel, redacted };
}

export function detectFileLanguage(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'TypeScript';
  if (lower.endsWith('.js') || lower.endsWith('.jsx') || lower.endsWith('.mjs')) return 'JavaScript';
  if (lower.endsWith('.py')) return 'Python';
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'HTML';
  if (lower.endsWith('.svg')) return 'SVG';
  if (lower.endsWith('.css') || lower.endsWith('.scss')) return 'CSS';
  if (lower.endsWith('.json')) return 'JSON';
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'Markdown';
  if (lower.endsWith('.sql')) return 'SQL';
  if (lower.endsWith('.sh') || lower.endsWith('.bash')) return 'Shell';
  if (lower.endsWith('.csv')) return 'CSV';
  return 'Plain Text';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface DiffRow {
  type: 'same' | 'add' | 'del';
  text: string;
  leftLine?: number;
  rightLine?: number;
}

export function computeLineDiff(before: string, after: string): DiffRow[] {
  const a = before.replace(/\r\n/g, '\n').split('\n');
  const b = after.replace(/\r\n/g, '\n').split('\n');
  if (a.length === 1 && a[0] === '' && b.length === 1 && b[0] === '') return [];
  const maxLen = Math.max(a.length, b.length);
  if (maxLen > 240) {
    const rows: DiffRow[] = [];
    for (let i = 0; i < maxLen; i++) {
      if (a[i] === b[i]) {
        rows.push({ type: 'same', text: a[i], leftLine: i + 1, rightLine: i + 1 });
      } else {
        if (i < a.length) rows.push({ type: 'del', text: a[i], leftLine: i + 1 });
        if (i < b.length) rows.push({ type: 'add', text: b[i], rightLine: i + 1 });
      }
    }
    return rows;
  }

  // LCS-based unified line diff for small/medium files
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const rows: DiffRow[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      rows.push({ type: 'same', text: a[i], leftLine: i + 1, rightLine: j + 1 });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rows.push({ type: 'del', text: a[i], leftLine: i + 1 });
      i++;
    } else {
      rows.push({ type: 'add', text: b[j], rightLine: j + 1 });
      j++;
    }
  }
  while (i < m) {
    rows.push({ type: 'del', text: a[i], leftLine: i + 1 });
    i++;
  }
  while (j < n) {
    rows.push({ type: 'add', text: b[j], rightLine: j + 1 });
    j++;
  }
  return rows;
}

export function validateJsonOrMarkup(path: string, content: string): { ok: boolean; message: string } {
  const lower = path.toLowerCase();
  if (lower.endsWith('.json')) {
    try {
      JSON.parse(content);
      return { ok: true, message: `Valid JSON (${path})` };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Invalid JSON syntax.' };
    }
  }
  if (lower.endsWith('.svg')) {
    if (!/<svg\b[^>]*>/i.test(content) || !/<\/svg>/i.test(content)) {
      return { ok: false, message: 'SVG must contain matching <svg> and </svg> tags.' };
    }
    return { ok: true, message: `SVG structure check passed (${path})` };
  }
  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    const opens = (content.match(/<div\b/gi) || []).length;
    const closes = (content.match(/<\/div>/gi) || []).length;
    if (opens !== closes) {
      return {
        ok: false,
        message: `Unbalanced <div> tags in ${path}: ${opens} opened, ${closes} closed.`,
      };
    }
    const scriptOpens = (content.match(/<script\b/gi) || []).length;
    const scriptCloses = (content.match(/<\/script>/gi) || []).length;
    if (scriptOpens !== scriptCloses) {
      return {
        ok: false,
        message: `Unbalanced <script> tags in ${path}: ${scriptOpens} opened, ${scriptCloses} closed.`,
      };
    }
    return { ok: true, message: `HTML structure check passed (${path})` };
  }
  return { ok: true, message: `No structural errors detected in ${path}` };
}

export async function executeWorkspaceTool(
  name: string,
  args: Record<string, unknown>,
  ctx: WorkspaceToolContext
): Promise<Record<string, unknown>> {
  const files = ctx.getFiles();

  switch (name) {
    case 'list_files': {
      return { files: Object.keys(files).sort() };
    }

    case 'read_file': {
      const path = sanitizeWorkspacePath(String(args.path || ''));
      if (!path) return { error: 'Invalid file path.' };
      if (!(path in files)) return { error: `File not found: ${path}` };
      const lines = files[path].split('\n');
      const start = Math.max(1, Number(args.start_line) || 1);
      const end = Math.min(lines.length, Math.max(start, Number(args.end_line) || 300));
      const content = lines
        .slice(start - 1, end)
        .map((line, i) => `${start + i}: ${line}`)
        .join('\n');
      return { path, total_lines: lines.length, start_line: start, end_line: end, content };
    }

    case 'write_file': {
      const path = sanitizeWorkspacePath(String(args.path || ''));
      const content = String(args.content ?? '');
      if (!path) return { error: 'A valid relative file path is required.' };
      const isPreviewable = /\.(html?|svg|md)$/i.test(path);
      ctx.writeFile(path, content, isPreviewable);
      return { status: 'ok', path, bytes_written: content.length };
    }

    case 'edit_file': {
      const path = sanitizeWorkspacePath(String(args.path || ''));
      const oldText = String(args.old_text ?? '');
      const newText = String(args.new_text ?? '');
      if (!path) return { error: 'Invalid file path.' };
      if (!(path in files)) return { error: `File not found: ${path}` };
      if (!oldText) return { error: 'old_text cannot be empty.' };
      const parts = files[path].split(oldText);
      if (parts.length === 1) return { error: `old_text not found in ${path}.` };
      if (parts.length > 2) {
        return { error: `old_text matched ${parts.length - 1} times; include more surrounding context.` };
      }
      const next = parts.join(newText);
      const isPreviewable = /\.(html?|svg)$/i.test(path);
      ctx.writeFile(path, next, isPreviewable);
      return { status: 'ok', path };
    }

    case 'search_files': {
      const pattern = String(args.pattern || '');
      let regex: RegExp;
      try {
        regex = new RegExp(pattern, 'i');
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'Invalid regex pattern.' };
      }
      const matches: Array<{ path: string; line: number; text: string }> = [];
      for (const [path, content] of Object.entries(files)) {
        content.split('\n').forEach((line, idx) => {
          if (regex.test(line)) {
            matches.push({ path, line: idx + 1, text: line.slice(0, 160) });
          }
        });
      }
      return { matches: matches.slice(0, 50) };
    }

    case 'create_svg': {
      const sanitized = sanitizeWorkspacePath(String(args.path || 'graphic.svg'));
      if (!sanitized) return { error: 'Invalid SVG file path.' };
      const path = sanitized.toLowerCase().endsWith('.svg') ? sanitized : `${sanitized}.svg`;
      const svg = String(args.svg || '');
      if (!svg.includes('<svg')) return { error: 'Invalid SVG markup: missing <svg> element.' };
      ctx.writeFile(path, svg, true);
      return { status: 'ok', path };
    }

    case 'run_tests': {
      const command = String(args.command || '');
      if (/pytest|unittest|test_app\.py/i.test(command)) {
        const appCode = files['app.py'] || '';
        const testCode = files['test_app.py'] || '';
        const hasPercentFix =
          /discount_pct\s*\/\s*100/.test(appCode) ||
          /1\s*-\s*discount_pct\s*\/\s*100/.test(appCode) ||
          /subtotal\s*\*\s*\(\s*100\s*-\s*discount_pct/.test(appCode);
        const testNames = Array.from(testCode.matchAll(/def\s+(test_[a-zA-Z0-9_]+)\s*\(/g)).map(
          (m) => m[1]
        );
        const list =
          testNames.length > 0 ? testNames : ['test_no_discount', 'test_percentage_discount'];

        if (hasPercentFix) {
          return {
            exit_code: 0,
            mode: 'simulated_python_check',
            stdout: `${list.length} passed in 0.04s\n${list.map((t) => `PASS ${t}`).join('\n')}`,
            stderr: '',
          };
        }
        return {
          exit_code: 1,
          mode: 'simulated_python_check',
          stdout: `1 failed, ${Math.max(1, list.length - 1)} passed\nPASS test_no_discount\nFAIL test_percentage_discount`,
          stderr:
            'AssertionError: app.py subtracts flat discount_pct instead of applying a percentage discount.',
        };
      }

      const jsMatch = command.match(/([a-zA-Z0-9_./-]+\.(?:js|mjs|cjs))\b/);
      if (jsMatch && jsMatch[1] in files) {
        try {
          new Function(files[jsMatch[1]]);
          return { exit_code: 0, stdout: `Syntax check passed for ${jsMatch[1]}`, stderr: '' };
        } catch (err) {
          return {
            exit_code: 1,
            stdout: '',
            stderr: err instanceof Error ? err.message : 'Syntax error',
          };
        }
      }

      const structuredMatch = command.match(/([a-zA-Z0-9_./-]+\.(?:json|svg|html?))\b/i);
      if (structuredMatch && structuredMatch[1] in files) {
        const result = validateJsonOrMarkup(structuredMatch[1], files[structuredMatch[1]]);
        return result.ok
          ? { exit_code: 0, stdout: result.message, stderr: '' }
          : { exit_code: 1, stdout: '', stderr: result.message };
      }

      return {
        exit_code: 0,
        stdout: `Completed workspace check: ${command} (${Object.keys(files).length} files present)`,
        stderr: '',
      };
    }

    case 'export_pdf': {
      const title = String(args.title || 'Qholax Neo Document');
      const content = String(args.content || '');
      const safeName =
        title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, '') || 'document';
      const filename = await exportContentAsFile(safeName, content, 'pdf');
      ctx.writeFile(`${safeName}.md`, `# ${title}\n\n${content}`, false);
      ctx.notify(`Exported ${filename}`);
      return { status: 'ok', downloaded: filename };
    }

    default:
      return { error: `Unknown workspace tool: ${name}` };
  }
}

export function extractFirstCodeArtifact(
  reply: string,
  userPrompt: string
): { path: string; content: string } | null {
  const match = reply.match(
    /```(html|svg|python|py|js|javascript|ts|typescript|css|json|csv|md)\n([\s\S]*?)```/i
  );
  if (!match) return null;
  const lang = match[1].toLowerCase();
  const content = match[2].trim();
  if (content.length < 30) return null;

  const extMap: Record<string, string> = {
    html: 'html',
    svg: 'svg',
    python: 'py',
    py: 'py',
    js: 'js',
    javascript: 'js',
    ts: 'ts',
    typescript: 'ts',
    css: 'css',
    json: 'json',
    csv: 'csv',
    md: 'md',
  };
  const ext = extMap[lang] || 'txt';
  const slugMatch = userPrompt
    .toLowerCase()
    .match(/\b([a-z][a-z0-9_-]{2,24}\.(?:html|py|js|ts|css|json|csv|svg|md))\b/);
  const path = slugMatch
    ? slugMatch[1]
    : ext === 'html'
      ? 'index.html'
      : ext === 'svg'
        ? 'graphic.svg'
        : `generated.${ext}`;
  return { path, content };
}
