import Groq from 'groq-sdk';
import { RequestError } from '../http-errors.js';

const latestFreeModel = 'qwen/qwen3.8-27b';
const stableFreeModels = {
  chat: 'openai/gpt-oss-20b',
  match: 'openai/gpt-oss-120b',
};

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
  timeout: 25000,
  maxRetries: 0,
});

export function limitInput(text, maxBytes) {
  const bytes = Buffer.from(text);
  if (bytes.length <= maxBytes) return text;
  const edge = Math.floor((maxBytes - 5) / 2);
  const first = bytes.subarray(0, edge).toString().replace(/\uFFFD+$/, '');
  const last = bytes.subarray(-edge).toString().replace(/^\uFFFD+/, '');
  return `${first}\n…\n${last}`;
}

export function resumeInput(fields, chunks) {
  const payload = { ...fields, resumeExcerpts: [] };
  let remaining = 5500 - Buffer.byteLength(JSON.stringify(payload));
  // Leave room for the instructions and completion within the Free plan's token budget.
  for (const chunk of chunks) {
    const size = Buffer.byteLength(JSON.stringify(chunk)) + 1;
    if (size > remaining) continue;
    payload.resumeExcerpts.push(chunk);
    remaining -= size;
  }
  return JSON.stringify(payload);
}

async function request(model, messages, options) {
  const reasoning = model === latestFreeModel ? 'none' :
    model.startsWith('openai/gpt-oss-') ? 'low' : undefined;
  const response = await groq.chat.completions.create({
    model,
    messages,
    ...(reasoning ? { reasoning_effort: reasoning } : {}),
    ...options,
  });
  const text = response.choices[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) {
    throw new RequestError(502, 'The AI provider returned no answer. Please try again.');
  }
  return text.trim();
}

function providerError(err) {
  if (err.status === 429) {
    return new RequestError(429, 'The AI request limit was reached. Please try again later.');
  }
  return err;
}

export async function complete(task, messages, options) {
  const primary = (task === 'chat' ? process.env.GROQ_CHAT_MODEL : process.env.GROQ_MATCH_MODEL)
    || latestFreeModel;
  const fallback = stableFreeModels[task];
  try {
    return await request(primary, messages, options);
  } catch (err) {
    const code = err.code ?? err.error?.code ?? err.error?.error?.code;
    const mayFallback = [404, 429, 503].includes(err.status) ||
      ['model_not_found', 'model_decommissioned'].includes(code);
    if (!mayFallback || primary === fallback) throw providerError(err);
    try {
      return await request(fallback, messages, options);
    } catch (fallbackError) {
      throw providerError(fallbackError);
    }
  }
}
