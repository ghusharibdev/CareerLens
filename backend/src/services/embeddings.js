import { pipeline } from '@huggingface/transformers';

let pipelinePromise;

async function embedDocuments(texts) {
  // Keep the same MiniLM model, quantization, and pooling as existing vectors.
  pipelinePromise ??= pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
    dtype: 'q8',
  }).catch((err) => {
    pipelinePromise = undefined;
    throw err;
  });
  const embed = await pipelinePromise;
  const vectors = [];
  for (let start = 0; start < texts.length; start += 16) {
    const batch = texts.slice(start, start + 16).map((text) => text.replace(/\n/g, ' '));
    const output = await embed(batch, { pooling: 'mean', normalize: true });
    vectors.push(...output.tolist());
  }
  return vectors;
}

export const embeddings = { embedDocuments };
