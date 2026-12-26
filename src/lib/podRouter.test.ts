import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { classifyPodInput, parseSkillMarkdown } from './podRouter';
import { tokenizeCode } from './syntaxHighlight';
import type { PodConfig } from '../types';

const CONFIG: PodConfig = {
  defaultRoute: 'chat',
  autoSend: true,
  codeKeywords: 'code, html, python, bug, api, react',
  taskKeywords: 'task:, todo:, remind me',
};

describe('classifyPodInput', () => {
  it('routes task keywords first', () => {
    assert.equal(classifyPodInput('todo: fix the python bug', CONFIG), 'task');
    assert.equal(classifyPodInput('Remind me to deploy', CONFIG), 'task');
  });

  it('routes code keywords to code mode', () => {
    assert.equal(classifyPodInput('Build an HTML calculator', CONFIG), 'code');
    assert.equal(classifyPodInput('Help debug this React hook', CONFIG), 'code');
  });

  it('falls back to configured defaultRoute', () => {
    assert.equal(classifyPodInput('Summarize world history in 3 bullets', CONFIG), 'chat');
    assert.equal(classifyPodInput('Summarize', { ...CONFIG, defaultRoute: 'code' }), 'code');
  });
});

describe('parseSkillMarkdown', () => {
  it('parses frontmatter, heading, description, and prompt body', () => {
    const md = `---\ncategory: Security\n---\n# API Auditor\nCheck endpoints for auth flaws.\n\nValidate every input strictly.`;
    const parsed = parseSkillMarkdown(md, 'api-auditor.md');
    assert.equal(parsed.name, 'API Auditor');
    assert.equal(parsed.category, 'Security');
    assert.equal(parsed.description, 'Check endpoints for auth flaws.');
    assert.ok(parsed.prompt.includes('Validate every input strictly.'));
  });

  it('falls back cleanly to filename without heading', () => {
    const parsed = parseSkillMarkdown('Keep replies crisp and structured.', 'crisp_writer.md');
    assert.equal(parsed.name, 'crisp writer');
    assert.equal(parsed.category, 'Custom');
    assert.equal(parsed.prompt, 'Keep replies crisp and structured.');
  });
});

describe('tokenizeCode', () => {
  it('tokenizes Python keywords, comments, and strings losslessly', () => {
    const sample = '# comment\ndef greet(name):\n    return "hi"';
    const tokens = tokenizeCode(sample, 'py');
    const joined = tokens.map((t) => t.text).join('');
    assert.equal(joined, sample);
    assert.ok(tokens.some((t) => t.kind === 'comment' && t.text === '# comment'));
    assert.ok(tokens.some((t) => t.kind === 'keyword' && t.text === 'def'));
    assert.ok(tokens.some((t) => t.kind === 'string' && t.text === '"hi"'));
  });

  it('tokenizes HTML tags and attributes losslessly', () => {
    const sample = '<div class="card">Hello</div>';
    const tokens = tokenizeCode(sample, 'html');
    assert.equal(tokens.map((t) => t.text).join(''), sample);
    assert.ok(tokens.some((t) => t.kind === 'tag' && t.text === 'div'));
    assert.ok(tokens.some((t) => t.kind === 'attr' && t.text === 'class'));
    assert.ok(tokens.some((t) => t.kind === 'string' && t.text === '"card"'));
  });

  it('tokenizes JSON keys vs string values', () => {
    const sample = '{"name": "Qholax", "count": 3, "active": true}';
    const tokens = tokenizeCode(sample, 'json');
    assert.equal(tokens.map((t) => t.text).join(''), sample);
    assert.ok(tokens.some((t) => t.kind === 'attr' && t.text === '"name"'));
    assert.ok(tokens.some((t) => t.kind === 'string' && t.text === '"Qholax"'));
    assert.ok(tokens.some((t) => t.kind === 'number' && t.text === '3'));
    assert.ok(tokens.some((t) => t.kind === 'keyword' && t.text === 'true'));
  });
});
