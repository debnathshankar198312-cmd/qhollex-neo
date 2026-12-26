import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLineDiff,
  detectFileLanguage,
  detectSensitiveSecret,
  executeWorkspaceTool,
  extractFirstCodeArtifact,
  formatFileSize,
  sanitizeWorkspacePath,
  validateJsonOrMarkup,
} from './workspaceTools';

describe('sanitizeWorkspacePath', () => {
  it('normalizes valid relative paths', () => {
    assert.equal(sanitizeWorkspacePath('src\\components/App.tsx'), 'src/components/App.tsx');
    assert.equal(sanitizeWorkspacePath('./utils/math.py'), 'utils/math.py');
    assert.equal(sanitizeWorkspacePath('  app.py  '), 'app.py');
  });

  it('rejects absolute paths, drive letters, and path traversal', () => {
    assert.equal(sanitizeWorkspacePath('/etc/passwd'), null);
    assert.equal(sanitizeWorkspacePath('C:\\Windows\\system32'), null);
    assert.equal(sanitizeWorkspacePath('../secret.env'), null);
    assert.equal(sanitizeWorkspacePath('a/../../b.txt'), null);
    assert.equal(sanitizeWorkspacePath(''), null);
  });
});

describe('detectSensitiveSecret', () => {
  it('flags and redacts API keys and tokens', () => {
    const sample = 'const key = "AIzaSyA1234567890123456789012345";';
    const result = detectSensitiveSecret(sample);
    assert.equal(result.found, true);
    assert.equal(result.label, 'Google API key');
    assert.ok(!result.redacted.includes('AIzaSyA'));
    assert.ok(result.redacted.includes('[REDACTED_SECRET]'));
  });

  it('leaves normal text untouched', () => {
    const res = detectSensitiveSecret('Hello world, explain React useMemo.');
    assert.equal(res.found, false);
    assert.equal(res.redacted, 'Hello world, explain React useMemo.');
  });
});

describe('detectFileLanguage & formatFileSize', () => {
  it('maps extensions to readable language names', () => {
    assert.equal(detectFileLanguage('src/App.tsx'), 'TypeScript');
    assert.equal(detectFileLanguage('app.py'), 'Python');
    assert.equal(detectFileLanguage('index.html'), 'HTML');
    assert.equal(detectFileLanguage('data.json'), 'JSON');
    assert.equal(detectFileLanguage('logo.svg'), 'SVG');
    assert.equal(detectFileLanguage('notes.txt'), 'Plain Text');
  });

  it('formats bytes cleanly', () => {
    assert.equal(formatFileSize(0), '0 B');
    assert.equal(formatFileSize(512), '512 B');
    assert.equal(formatFileSize(2048), '2.0 KB');
    assert.equal(formatFileSize(1024 * 1024 * 1.5), '1.50 MB');
  });
});

describe('computeLineDiff', () => {
  it('detects added, deleted, and unchanged lines', () => {
    const rows = computeLineDiff('a\nb\nc', 'a\nx\nc\nd');
    assert.ok(rows.some((r) => r.type === 'same' && r.text === 'a'));
    assert.ok(rows.some((r) => r.type === 'del' && r.text === 'b'));
    assert.ok(rows.some((r) => r.type === 'add' && r.text === 'x'));
    assert.ok(rows.some((r) => r.type === 'add' && r.text === 'd'));
  });
});

describe('validateJsonOrMarkup & run_tests', () => {
  it('validates JSON, SVG, and HTML', () => {
    assert.equal(validateJsonOrMarkup('config.json', '{"ok":true}').ok, true);
    assert.equal(validateJsonOrMarkup('config.json', '{bad}').ok, false);
    assert.equal(validateJsonOrMarkup('icon.svg', '<svg><circle/></svg>').ok, true);
    assert.equal(validateJsonOrMarkup('icon.svg', '<div>nope</div>').ok, false);
    assert.equal(validateJsonOrMarkup('page.html', '<div><p>hi</p></div>').ok, true);
    assert.equal(validateJsonOrMarkup('page.html', '<div><p>hi</p>').ok, false);
  });

  it('reports python bug failure before fix and pass after fix', async () => {
    const files: Record<string, string> = {
      'app.py': 'def calculate_total(items, discount_pct=0):\n    return subtotal - discount_pct\n',
      'test_app.py': 'def test_no_discount(): pass\ndef test_percentage_discount(): pass\n',
    };
    const ctx = {
      getFiles: () => files,
      writeFile: (p: string, c: string) => {
        files[p] = c;
      },
      notify: () => {},
    };
    const failRes = await executeWorkspaceTool('run_tests', { command: 'pytest' }, ctx);
    assert.equal(failRes.exit_code, 1);

    files['app.py'] = 'def calculate_total(items, discount_pct=0):\n    return subtotal * (1 - discount_pct / 100)\n';
    const passRes = await executeWorkspaceTool('run_tests', { command: 'pytest' }, ctx);
    assert.equal(passRes.exit_code, 0);
  });
});

describe('extractFirstCodeArtifact', () => {
  it('extracts filename from user prompt and code block content', () => {
    const reply = 'Here is your app:\n```html\n<!doctype html><html><body>Hello Calculator App!</body></html>\n```';
    const art = extractFirstCodeArtifact(reply, 'Build calculator.html for me');
    assert.ok(art);
    assert.equal(art.path, 'calculator.html');
    assert.ok(art.content.includes('Hello Calculator'));
  });
});
