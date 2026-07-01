// mm/src/steps/PreviewStep.js
// Step 3 of the workflow: renders a paginated two-page book spread from the uploaded manuscript.
// Supports DOCX (via mammoth), PDF (via pdfjs-dist), TXT, and MD file types.
// Rendered inside WorkflowContainer via WorkflowPage at /workflow/preview.
import React, { useEffect, useMemo, useState } from 'react';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf';

import { useWorkflow } from '../store/workflowContext';
import { loadWorkflowFiles } from '../utils/fileStore';

// Point the pdfjs worker at a CDN-hosted script to avoid bundling it into the main chunk
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/5.7.284/pdf.worker.min.js';

const SAMPLE_TEXT = `Upload a PDF, TXT, MD, or DOCX file to see a live manuscript preview here.`;

// Characters per simulated page — roughly one page of 12pt prose at standard margins
const PAGE_CHAR_LIMIT = 1200;

// Extract all text from a PDF file by iterating every page via pdfjs-dist.
// Returns a single concatenated string with double newlines between pages.
async function extractTextFromPdf(file) {
  const arrayBuffer = await file.arrayBuffer();

  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  let fullText = '';

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    const pageText = textContent.items
      .map((item) => item.str)
      .join(' ')
      .trim();

    fullText += `\n\n${pageText}`;
  }

  return fullText.trim();
}

// Dispatch text extraction to the appropriate method based on file extension.
// Returns extracted text string or '' on failure/unsupported type.
async function extractTextFromFile(file) {
  if (!file) return '';

  const name = file.name || '';
  const ext = name.split('.').pop()?.toLowerCase();

  try {
    if (ext === 'txt' || ext === 'md') {
      return await file.text();
    }

    if (ext === 'docx') {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      return result.value || '';
    }

    if (ext === 'pdf') {
      return await extractTextFromPdf(file);
    }

    return '';
  } catch (err) {
    console.error('Preview extraction failed:', err);
    return '';
  }
}

// Splits the manuscript text into PAGE_CHAR_LIMIT-sized chunks and prepends a title page.
// Returns: array of { type: 'title'|'body', title?, author?, text? } — consumed by renderPage().
function buildPagesFromText(text, bookTitle, authorName) {
  const cleanText = (text || '').trim() || SAMPLE_TEXT;

  const chunks = [];

  for (let i = 0; i < cleanText.length; i += PAGE_CHAR_LIMIT) {
    chunks.push(cleanText.slice(i, i + PAGE_CHAR_LIMIT));
  }

  const title = bookTitle || 'Your Book Title';
  const author = authorName || 'Author Name';

  return [
    { type: 'title', title, author },
    ...chunks.map((chunk) => ({
      type: 'body',
      text: chunk,
    })),
  ];
}

// Renders a two-column book-spread preview with left/right page navigation.
// Shows a design summary panel on the right with the chosen typography, layout, and trim.
export default function PreviewStep() {
  const { manuscriptFiles, bookDetails, design } = useWorkflow();

  const [storedFiles, setStoredFiles] = useState([]);
  const [pages, setPages] = useState([]);
  // spreadIndex is the current two-page spread number (0-indexed); each spread = two pages
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [previewMessage, setPreviewMessage] = useState('');

  // On mount: load all file blobs from IndexedDB to have them available for text extraction
  useEffect(() => {
    let mounted = true;

    async function loadFiles() {
      setLoading(true);
      setPreviewMessage('');

      try {
        const files = await loadWorkflowFiles();

        if (!mounted) return;

        setStoredFiles(files || []);
      } catch (err) {
        console.error('Could not load workflow files:', err);

        if (!mounted) return;

        setStoredFiles([]);
        setPreviewMessage('Could not load the uploaded file for preview.');
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadFiles();

    return () => {
      mounted = false;
    };
  }, []);

  // Choose which stored file to extract preview text from.
  // Priority: file tagged "Main Manuscript" by id → by tag → first file in the list.
  const selectedPreviewFile = useMemo(() => {
    if (!storedFiles.length) return null;

    const mainMeta =
      manuscriptFiles?.find((f) => f.tag === 'Main Manuscript') ||
      manuscriptFiles?.[0];

    return (
      storedFiles.find((f) => f.id === mainMeta?.id) ||
      storedFiles.find((f) => f.tag === 'Main Manuscript') ||
      storedFiles[0]
    );
  }, [storedFiles, manuscriptFiles]);

  // Re-runs whenever the selected file or book details change; extracts text and rebuilds pages array
  useEffect(() => {
    let mounted = true;

    async function buildPreview() {
      const title = bookDetails?.title || '';
      const author = bookDetails?.author || '';

      if (!selectedPreviewFile?.file) {
        const built = buildPagesFromText('', title, author);

        if (mounted) {
          setPages(built);
          setSpreadIndex(0);
        }

        return;
      }

      setPreviewMessage('');

      const extractedText = await extractTextFromFile(selectedPreviewFile.file);

      if (!extractedText) {
        const ext = selectedPreviewFile?.name?.split('.').pop()?.toLowerCase();

        if (ext === 'pdf') {
          setPreviewMessage(
            'This PDF loaded, but no text could be extracted. It may be a scanned/image-only PDF.'
          );
        } else {
          setPreviewMessage('No readable text could be extracted from this file.');
        }
      }

      const built = buildPagesFromText(extractedText, title, author);

      if (mounted) {
        setPages(built);
        setSpreadIndex(0);
      }
    }

    buildPreview();

    return () => {
      mounted = false;
    };
  }, [selectedPreviewFile, bookDetails]);

  const totalSpreads = Math.max(1, Math.ceil(pages.length / 2));
  const safeSpreadIndex = Math.min(spreadIndex, totalSpreads - 1);

  const leftPage = pages[safeSpreadIndex * 2] || null;
  const rightPage = pages[safeSpreadIndex * 2 + 1] || null;

  const currentFormatLabel =
    design?.trim === '5x8'
      ? '5"×8" Format'
      : design?.trim === '55x85'
      ? '5.5"×8.5" Format'
      : '6"×9" Format';

  const typographyLabel = design?.typography || 'Hybrid';
  const layoutLabel = design?.layout || 'Standard';

  const trimLabel =
    design?.trim === '5x8'
      ? '5"×8"'
      : design?.trim === '55x85'
      ? '5.5"×8.5"'
      : '6"×9"';

  const renderPage = (page) => {
    if (!page) return null;

    if (page.type === 'title') {
      return (
        <div className="h-full min-h-[420px] flex flex-col items-center justify-center text-center">
          <h2 className="text-2xl font-semibold mb-2">
            {page.title}
          </h2>
          <p className="text-slate-500">by {page.author}</p>
        </div>
      );
    }

    return (
      <div className="min-h-[420px] text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
        {page.text}
      </div>
    );
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8">
      <div className="flex-1">
        <div className="mb-4 text-slate-500 text-sm">
          Live Preview — {currentFormatLabel}
          {loading ? <span className="ml-2 text-slate-400">Loading files…</span> : null}
        </div>

        {previewMessage ? (
          <div className="mb-4 border border-yellow-200 bg-yellow-50 rounded-xl p-4 text-sm text-yellow-800">
            {previewMessage}
          </div>
        ) : null}

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 flex flex-col items-center">
          <div className="w-full max-w-3xl mb-3 text-xs text-slate-500 flex items-center justify-between">
            <div>
              Preview source:{' '}
              <span className="font-medium text-slate-700">
                {selectedPreviewFile?.name || 'Sample text'}
              </span>
            </div>

            <div>
              Stored files:{' '}
              <span className="font-medium text-slate-700">
                {storedFiles.length}
              </span>
            </div>
          </div>

          <div className="flex w-full max-w-3xl bg-white shadow-md rounded-xl overflow-hidden">
            <div className="flex-1 border-r border-slate-200 px-6 py-8">
              {renderPage(leftPage)}
            </div>

            <div className="flex-1 px-6 py-8">
              {renderPage(rightPage)}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between w-full max-w-3xl">
            <button
              type="button"
              onClick={() => setSpreadIndex((idx) => Math.max(0, idx - 1))}
              disabled={safeSpreadIndex === 0}
              className={`text-sm px-3 py-1 rounded ${
                safeSpreadIndex === 0
                  ? 'text-slate-300 cursor-not-allowed'
                  : 'text-blue-600 hover:bg-blue-50'
              }`}
            >
              ‹ Previous
            </button>

            <div className="text-xs text-slate-500">
              Page spread {safeSpreadIndex + 1} of {totalSpreads}
            </div>

            <button
              type="button"
              onClick={() => setSpreadIndex((idx) => Math.min(totalSpreads - 1, idx + 1))}
              disabled={safeSpreadIndex === totalSpreads - 1}
              className={`text-sm px-3 py-1 rounded ${
                safeSpreadIndex === totalSpreads - 1
                  ? 'text-slate-300 cursor-not-allowed'
                  : 'text-blue-600 hover:bg-blue-50'
              }`}
            >
              Next ›
            </button>
          </div>
        </div>
      </div>

      <div className="w-full lg:w-80">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <h3 className="text-lg font-semibold mb-4 text-slate-900">Your Design</h3>

          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-slate-500">Typography</dt>
              <dd className="font-medium text-slate-900">{typographyLabel}</dd>
            </div>

            <div>
              <dt className="text-slate-500">Layout</dt>
              <dd className="font-medium text-slate-900">{layoutLabel}</dd>
            </div>

            <div>
              <dt className="text-slate-500">Trim</dt>
              <dd className="font-medium text-slate-900">{trimLabel}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
