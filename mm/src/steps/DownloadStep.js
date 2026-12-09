// mm/src/steps/downloadStep.js
// Renders the formatted file download UI after a successful payment.
// Guards access by checking order.paymentStatus; redirects to /workflow/order if unpaid.
// Uses the exact same formatting pipeline (utils/buildFormattedBook) as
// PreviewStep and CompleteOrderStep's paid view, so the download always
// matches what was previewed.
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkflow } from '../store/workflowContext';
import { loadWorkflowFiles } from '../utils/fileStore';
import { buildFormattedBook } from '../utils/buildFormattedBook';
import { printFormattedBook, requestBackendConversion, downloadFormattedHtml } from '../utils/exportBook';

// Renders download buttons for the formatted PDF and EPUB outputs.
// Used on the /workflow/download route (not currently in the WorkflowPage router but available standalone).
export default function DownloadStep() {
  const nav = useNavigate();
  const { manuscriptFiles, bookDetails, design, order, resetWorkflow } = useWorkflow();

  const isPaid = order?.paymentStatus === 'paid';
  const bookTitle = bookDetails?.title || 'Formatted Book';

  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  if (!isPaid) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
        <h2 className="text-2xl font-semibold text-slate-900">Payment Required</h2>
        <p className="mt-2 text-slate-600">You must complete payment before downloading your formatted files.</p>

        <button
          type="button"
          onClick={() => nav('/workflow/order')}
          className="mt-6 px-5 py-2 rounded-md bg-blue-600 text-white hover:bg-blue-700"
        >
          Go to Order
        </button>
      </div>
    );
  }

  async function runFormattingPipeline() {
    const storedFiles = await loadWorkflowFiles();
    return buildFormattedBook({ storedFiles, manuscriptFiles, bookDetails, design });
  }

  async function handleDownloadPdf() {
    setError('');
    setBusy('pdf');
    try {
      const { html, css, warning } = await runFormattingPipeline();
      if (warning && !html) throw new Error(warning);
      await printFormattedBook({ html, css, title: bookTitle });
      // NOTE: the source manuscript is deliberately NOT cleared here — the
      // user may still want to download the EPUB too, which needs the same
      // stored file. Everything is cleared together via handleStartNewBook
      // once the user is actually done with this order.
    } catch (e) {
      console.error(e);
      setError(e?.message || 'Could not generate the print-ready PDF.');
    } finally {
      setBusy('');
    }
  }

  async function handleDownloadEpub() {
    setError('');
    setBusy('epub');
    try {
      const { html, css, rules, warning } = await runFormattingPipeline();
      if (warning && !html) throw new Error(warning);

      try {
        const blob = await requestBackendConversion({ html, css, rules, format: 'epub' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${bookTitle.replace(/[^a-z0-9-_]+/gi, '_')}.epub`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
      } catch (conversionErr) {
        console.warn('EPUB backend conversion unavailable, falling back to formatted HTML:', conversionErr?.message || conversionErr);
        downloadFormattedHtml({ html, css, title: bookTitle });
      }
    } catch (e) {
      console.error(e);
      setError(e?.message || 'Could not generate the eBook package.');
    } finally {
      setBusy('');
    }
  }

  async function handleStartNewBook() {
    await resetWorkflow();
    nav('/workflow/start');
  }

  return (
    <div className="text-center bg-white border border-slate-200 rounded-xl p-8">
      <h2 className="text-2xl font-semibold text-slate-900 mb-2">Download Your Files</h2>
      <p className="text-slate-600">
        Your formatted manuscript and print-ready files are generated with the same
        Amazon/KDP formatting rules used in your preview.
      </p>

      {error ? (
        <div className="mt-4 border border-red-200 bg-red-50 rounded-xl p-4 text-sm text-red-700 text-left">
          {error}
        </div>
      ) : null}

      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
        <div className="border rounded-lg p-5">
          <div className="font-semibold text-slate-900">Print-ready PDF</div>
          <div className="text-sm text-slate-600 mt-1">Trim size + margins + typography applied</div>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={!!busy}
            className="mt-4 px-4 py-2 rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy === 'pdf' ? 'Preparing…' : 'Download PDF'}
          </button>
        </div>

        <div className="border rounded-lg p-5">
          <div className="font-semibold text-slate-900">eBook Package</div>
          <div className="text-sm text-slate-600 mt-1">EPUB + cover assets</div>
          <button
            type="button"
            onClick={handleDownloadEpub}
            disabled={!!busy}
            className="mt-4 px-4 py-2 rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy === 'epub' ? 'Preparing…' : 'Download EPUB'}
          </button>
        </div>
      </div>

      <div className="mt-8 pt-6 border-t border-slate-100">
        <p className="text-sm text-slate-500 mb-3">Done downloading? Start a new book from scratch.</p>
        <button
          type="button"
          onClick={handleStartNewBook}
          className="px-5 py-2 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
        >
          Start a New Book
        </button>
      </div>
    </div>
  );
}
