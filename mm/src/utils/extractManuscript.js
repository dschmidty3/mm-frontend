// mm/src/utils/extractManuscript.js
// Extracts manuscript content as semantic HTML from an uploaded file, so the
// same bookFormatter pipeline can run for the live preview and the final
// export. DOCX keeps real headings/images (via mammoth.convertToHtml); PDF/TXT/MD
// are plain text, converted to HTML via bookFormatter.textToManuscriptHtml.
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import { textToManuscriptHtml } from './bookFormatter';

// Self-hosted-friendly worker: pulled from the installed pdfjs-dist version via cdnjs,
// so it never drifts out of sync with the bundled API (mismatched versions throw at runtime).
pdfjsLib.GlobalWorkerOptions.workerSrc =
  `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

async function extractTextFromPdf(file) {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  let fullText = '';
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const pageText = textContent.items.map((item) => item.str).join(' ').trim();
    fullText += `\n\n${pageText}`;
  }
  return fullText.trim();
}

// Mammoth's default style map keeps Word's Heading 1/2 as real <h1>/<h2>, and
// inline images come through as <img src="data:..."> — both feed straight
// into bookFormatter's TOC generation and image rules.
async function extractHtmlFromDocx(file) {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.convertToHtml(
    { arrayBuffer },
    {
      styleMap: [
        "p[style-name='Heading 1'] => h1:fresh",
        "p[style-name='Heading 2'] => h2:fresh",
        "p[style-name='Title'] => h1:fresh",
      ],
    }
  );
  return result.value || '';
}

/**
 * Extracts manuscript content as HTML for a given stored file.
 * Returns: { html, warning } — warning is set (html still returned, possibly
 * empty) when extraction partially/fully failed, so callers can show a message
 * without throwing.
 */
export async function extractManuscriptHtml(file) {
  if (!file) return { html: '', warning: 'No manuscript file was found.' };

  const name = file.name || '';
  const ext = name.split('.').pop()?.toLowerCase();

  try {
    if (ext === 'docx') {
      const html = await extractHtmlFromDocx(file);
      return { html, warning: html ? '' : 'No readable content could be extracted from this DOCX file.' };
    }

    if (ext === 'txt' || ext === 'md') {
      const raw = await file.text();
      return { html: textToManuscriptHtml(raw), warning: '' };
    }

    if (ext === 'pdf') {
      const raw = await extractTextFromPdf(file);
      if (!raw) {
        return { html: '', warning: 'This PDF loaded, but no text could be extracted. It may be a scanned/image-only PDF.' };
      }
      return { html: textToManuscriptHtml(raw), warning: '' };
    }

    return { html: '', warning: `Unsupported file type ".${ext}" — upload a DOCX, PDF, TXT, or MD file.` };
  } catch (err) {
    console.error('Manuscript extraction failed:', err);
    return { html: '', warning: 'Could not read this file for formatting.' };
  }
}
