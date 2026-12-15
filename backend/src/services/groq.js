import Groq from 'groq-sdk';

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
  timeout: 25000,
  maxRetries: 1,
});

export async function complete(model, messages, options) {
  const response = await groq.chat.completions.create({
    model,
    messages,
    ...(model.startsWith('openai/gpt-oss-') ? { reasoning_effort: 'low' } : {}),
    ...options,
  });
  const text = response.choices[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) {
    throw new Error('The AI provider returned no answer.');
  }
  return text.trim();
}
