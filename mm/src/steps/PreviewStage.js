// mm/src/steps/previewStage.js
import React, { useEffect, useState } from 'react';
import mammoth from 'mammoth';
import { useWorkflow } from '../store/workflowContext';

const SAMPLE_TEXT = `In the quiet town of Millbrook, where autumn leaves danced through cobblestone streets and the scent of fresh bread wafted from corner bakeries, something remarkable was about to unfold.

Margaret closed her weathered journal, its pages filled with decades of dreams and observations. Today marked the beginning of a new chapter—not just in her writing, but in her life.

"Every story begins with a single word," she whispered to herself, pen hovering over a fresh page. "And every word carries the weight of possibility."`;

const PAGE_CHAR_LIMIT = 1200; // rough chunk size per page

// Extract plain text from different file types
async function extractTextFromFile(file) {
  if (!file) return null;

  const name = file.name || '';
  const ext = name.split('.').pop().toLowerCase();

  try {
    if (ext === 'txt' || ext === 'md') {
      // Browser built-in
      return await file.text();
    }

    if (ext === 'docx') {
      // Use mammoth to extract raw text from .docx
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      return result.value;
    }

    // Unsupported types (pdf, etc.): fall back to null
    return null;
  } catch (err) {
    console.error('Error extracting text from file for preview:', err);
    return null;
  }
}

// Turn one long text into an array of "pages"
function buildPagesFromText(text, bookTitle, authorName) {
  const cleanText = (text || '').trim() || SAMPLE_TEXT;

  // Split body into chunks
  const chunks = [];
  for (let i = 0; i < cleanText.length; i += PAGE_CHAR_LIMIT) {
    chunks.push(cleanText.slice(i, i + PAGE_CHAR_LIMIT));
  }

  const title = bookTitle || 'Your Book Title';
  const author = authorName || 'Author Name';

  const pages = [];

  // First two pages: title spread
  pages.push({ type: 'title', title, author });
  pages.push({ type: 'title', title, author });

  // Remaining pages: body
  chunks.forEach((chunk) => {
    pages.push({ type: 'body', text: chunk });
  });

  return pages;
}

const PreviewStep = () => {
  const { manuscriptFiles, bookDetails, design } = useWorkflow();
  const [pages, setPages] = useState([]);
  const [spreadIndex, setSpreadIndex] = useState(0); // each spread is two pages

  useEffect(() => {
    const loadPreview = async () => {
      if (!manuscriptFiles || manuscriptFiles.length === 0) {
        // No file: just build pages from sample text
        const pages = buildPagesFromText(
          null,
          bookDetails?.title,
          bookDetails?.author
        );
        setPages(pages);
        setSpreadIndex(0);
        return;
      }

      const first = manuscriptFiles[0];
      const file = first.file;

      const extracted = await extractTextFromFile(file);
      const pages = buildPagesFromText(
        extracted,
        bookDetails?.title,
        bookDetails?.author
      );
      setPages(pages);
      setSpreadIndex(0);
    };

    loadPreview();
  }, [manuscriptFiles, bookDetails]);

  const totalSpreads = Math.max(1, Math.ceil(pages.length / 2));
  const safeSpreadIndex = Math.min(spreadIndex, totalSpreads - 1);
  const leftPage = pages[safeSpreadIndex * 2] || null;
  const rightPage = pages[safeSpreadIndex * 2 + 1] || null;

  const goPrevious = () => {
    setSpreadIndex((idx) => Math.max(0, idx - 1));
  };

  const goNext = () => {
    setSpreadIndex((idx) => Math.min(totalSpreads - 1, idx + 1));
  };

  const currentFormatLabel =
    design?.trim === '5x8'
      ? '5"×8" Format'
      : design?.trim === '55x85'
      ? '5.5"×8.5" Format'
      : design?.trim === '6x9'
      ? '6"×9" Format'
      : '6"×9" Format';

  const typographyLabel = design?.typography || 'Hybrid';
  const layoutLabel = design?.layout || 'Standard';
  const trimLabel =
    design?.trim === '5x8'
      ? '5"×8"'
      : design?.trim === '55x85'
      ? '5.5"×8.5"'
      : design?.trim === '6x9'
      ? '6"×9"'
      : '6"×9"';

  return (
    <div className="flex flex-col lg:flex-row gap-8">
      {/* Left: interactive book preview */}
      <div className="flex-1">
        <div className="mb-4 text-slate-500 text-sm">
          Live Preview — {currentFormatLabel}
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 flex flex-col items-center">
          <div className="flex w-full max-w-3xl bg-white shadow-md rounded-xl overflow-hidden">
            {/* Left page */}
            <div className="flex-1 border-r border-slate-200 px-6 py-8">
              {leftPage ? (
                leftPage.type === 'title' ? (
                  <div className="h-full flex flex-col items-center justify-center text-center">
                    <h2 className="text-2xl font-semibold mb-2">
                      {bookDetails?.title || 'Your Book Title'}
                    </h2>
                    <p className="text-slate-500">
                      by {bookDetails?.author || 'Author Name'}
                    </p>
                  </div>
                ) : (
                  <div className="text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
                    {leftPage.text}
                  </div>
                )
              ) : null}
            </div>

            {/* Right page */}
            <div className="flex-1 px-6 py-8">
              {rightPage ? (
                rightPage.type === 'title' ? (
                  <div className="h-full flex flex-col items-center justify-center text-center">
                    <h2 className="text-2xl font-semibold mb-2">
                      {bookDetails?.title || 'Your Book Title'}
                    </h2>
                    <p className="text-slate-500">
                      by {bookDetails?.author || 'Author Name'}
                    </p>
                  </div>
                ) : (
                  <div className="text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
                    {rightPage.text}
                  </div>
                )
              ) : null}
            </div>
          </div>

          {/* Spread controls */}
          <div className="mt-4 flex items-center justify-between w-full max-w-3xl">
            <button
              onClick={goPrevious}
              disabled={safeSpreadIndex === 0}
              className={`text-sm px-3 py-1 rounded ${
                safeSpreadIndex === 0
                  ? 'text-slate-300 cursor-not-allowed'
                  : 'text-blue-600 hover:bg-blue-50'
              }`}
            >
              ‹ Previous
            </button>

            <div className="flex items-center gap-1">
              {Array.from({ length: totalSpreads }).map((_, i) => (
                <span
                  key={i}
                  className={`w-2 h-2 rounded-full ${
                    i === safeSpreadIndex
                      ? 'bg-blue-600'
                      : 'bg-slate-300'
                  }`}
                />
              ))}
            </div>

            <button
              onClick={goNext}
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

      {/* Right: design summary */}
      <div className="w-full lg:w-80">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <h3 className="text-lg font-semibold mb-4 text-slate-900">
            Your Design
          </h3>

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

          <p className="mt-4 text-xs text-slate-500">
            Tip: you can go back to the Design step to tweak any option before
            generating final files.
          </p>
        </div>
      </div>
    </div>
  );
};

export default PreviewStep;
