import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { embeddings } from './embeddings.js';
import { replaceResumeIndex } from './qdrant.js';
import { extractResumePages } from './resumePdf.js';

const splitter = new RecursiveCharacterTextSplitter({ chunkSize: 800, chunkOverlap: 100 });

export async function embedResume(buffer, userId, fileName) {
  const pages = await extractResumePages(buffer);
  const chunks = await splitter.createDocuments(pages);
  const texts = chunks.map((chunk) => chunk.pageContent);
  const vectors = await embeddings.embedDocuments(texts);
  await replaceResumeIndex(userId, fileName, texts, vectors);
}
