import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extractResumePages } from '../src/services/resumePdf.js';

function pdfFixture(text) {
  const stream = `BT /F1 12 Tf 20 40 Td (${text}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return String(offset).padStart(10, '0');
  });
  const xref = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.map((off) => `${off} 00000 n \n`).join('')}`;
  pdf += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf);
}

test('a text PDF can be read directly from upload bytes', async () => {
  assert.deepEqual(await extractResumePages(pdfFixture('Backend developer')), ['Backend developer']);
});

test('invalid and empty resume PDFs return actionable client errors', async () => {
  await assert.rejects(extractResumePages(Buffer.from('not a PDF')), { status: 400 });
  await assert.rejects(extractResumePages(pdfFixture('')), { status: 422 });
});
