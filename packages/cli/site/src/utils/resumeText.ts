/** Plain text from a resume file, in the browser. PDF via pdf.js (loaded on demand); .txt and .md as-is. */

export const RESUME_TEXT_ACCEPT = '.pdf,.txt,.md';

export async function resumeFileToText(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.txt') || name.endsWith('.md')) return file.text();
  if (name.endsWith('.pdf')) return pdfToText(await file.arrayBuffer());
  if (name.endsWith('.docx')) {
    throw new Error(
      'Word files can’t be read in the browser yet. Save it as a PDF, or paste the text.',
    );
  }
  throw new Error('Use a PDF, .txt or .md file, or paste the text.');
}

async function pdfToText(buffer: ArrayBuffer): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
  const pages: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    let out = '';
    for (const item of content.items) {
      if (!('str' in item)) continue;
      out += item.str;
      out += item.hasEOL ? '\n' : ' ';
    }
    pages.push(out);
  }
  return pages.join('\n');
}
