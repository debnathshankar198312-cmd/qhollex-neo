import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getProviderStatuses,
  isExternalProviderModel,
  sanitizeCustomModelId,
  sanitizeModel,
  sanitizeThinkingLevel,
} from './providers.ts';

test('getProviderStatuses includes 17 providers with recommendedModels', () => {
  const list = getProviderStatuses();
  assert.ok(list.length >= 17);
  const ids = new Set(list.map((p) => p.id));
  for (const expected of [
    'gemini',
    'anthropic',
    'openai',
    'groq',
    'deepseek',
    'mistral',
    'openrouter',
    'xai',
    'together',
    'fireworks',
    'cohere',
    'perplexity',
    'huggingface',
    'nvidia',
    'cerebras',
    'sambanova',
    'custom',
  ]) {
    assert.equal(ids.has(expected as never), true, `Missing provider ${expected}`);
  }
});

test('isExternalProviderModel classifies gemini vs external accurately', () => {
  assert.equal(isExternalProviderModel('gemini-helium'), false);
  assert.equal(isExternalProviderModel('gemini-4-hydrogen'), false);
  assert.equal(isExternalProviderModel('perplexity'), true);
  assert.equal(isExternalProviderModel('cerebras'), true);
  assert.equal(isExternalProviderModel('sambanova'), true);
  assert.equal(isExternalProviderModel('nvidia'), true);
});

test('sanitizeModel falls back to gemini-helium for unknown ids', () => {
  assert.equal(sanitizeModel('together'), 'together');
  assert.equal(sanitizeModel('unknown-model-xyz'), 'gemini-helium');
});

test('sanitizeCustomModelId validates characters and length', () => {
  assert.equal(sanitizeCustomModelId('meta-llama/Llama-3.3-70B-Instruct'), 'meta-llama/Llama-3.3-70B-Instruct');
  assert.equal(sanitizeCustomModelId('bad model with spaces'), undefined);
  assert.equal(sanitizeCustomModelId(''), undefined);
});

test('sanitizeThinkingLevel clamps unsupported levels per Gemini model', () => {
  assert.equal(sanitizeThinkingLevel('minimal', 'gemini-4-hydrogen'), 'low');
  assert.equal(sanitizeThinkingLevel('high', 'gemini-3.5-flash-lite'), 'low');
  assert.equal(sanitizeThinkingLevel('medium', 'gemini-helium'), 'medium');
});
