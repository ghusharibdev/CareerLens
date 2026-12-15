import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { RequestError } from '../http-errors.js';

export async function extractResumePages(buffer) {
  if (!buffer.subarray(0, 1024).includes(Buffer.from('%PDF-'))) {
    throw new RequestError(400, 'Choose a valid PDF resume.');
  }

  const task = getDocument({
    data: new Uint8Array(buffer),
    isEvalSupported: false,
    useSystemFonts: true,
  });
  const pages = [];
  let textLength = 0;
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 20) throw new RequestError(422, 'The resume must be 20 pages or fewer.');
    for (let index = 1; index <= pdf.numPages; index += 1) {
      const page = await pdf.getPage(index);
      const { items } = await page.getTextContent();
      const text = items.map((item) => item.str ?? '').join(' ').trim();
      textLength += text.length;
      if (textLength > 60000) throw new RequestError(422, 'The resume contains too much text.');
      if (text) pages.push(text);
    }
  } catch (err) {
    if (err instanceof RequestError) throw err;
    throw new RequestError(422, 'The PDF could not be read. Try an unlocked, text-based PDF.');
  } finally {
    await task.destroy();
  }

  if (!pages.length) throw new RequestError(422, 'No selectable text was found in this PDF.');
  return pages;
}
