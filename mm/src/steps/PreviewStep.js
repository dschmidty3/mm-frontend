// mm/src/steps/PreviewStep.js
// Step 3 of the workflow: live preview of the manuscript formatted against
// Amazon/KDP rules (margins, fonts, images, cover page, table of contents).
// Rendered inside WorkflowContainer via WorkflowPage at /workflow/preview.
//
// Uses the exact same formatting pipeline (utils/buildFormattedBook +
// utils/bookFormatter) that the final download step exports from, via a
// self-hosted TinyMCE viewer — so what's previewed here is what gets
// downloaded later.
import React, { useEffect, useState } from 'react';

import { useWorkflow } from '../store/workflowContext';
import { loadWorkflowFiles } from '../utils/fileStore';
import { buildFormattedBook } from '../utils/buildFormattedBook';
import { printFormattedBook } from '../utils/exportBook';
import TinyMceBookViewer from '../components/TinyMceBookViewer';

// Renders the formatted book via TinyMCE on the left, and a design summary
// panel on the right with the chosen typography, layout, trim, and rule source.
export default function PreviewStep() {
  const { manuscriptFiles, bookDetails, design } = useWorkflow();

  const [storedFiles, setStoredFiles] = useState([]);
  const [formatted, setFormatted] = useState({ html: '', css: '', rules: null, selectedFile: null });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  // On mount: load all file blobs from IndexedDB to have them available for formatting.
  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const files = await loadWorkflowFiles();
        if (mounted) setStoredFiles(files || []);
      } catch (err) {
        console.error('Could not load workflow files:', err);
        if (mounted) {
          setStoredFiles([]);
          setMessage('Could not load the uploaded file for preview.');
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Re-run the full formatting pipeline whenever the source file or design changes.
  useEffect(() => {
    let mounted = true;

    (async () => {
      setLoading(true);
      setMessage('');

      try {
        const result = await buildFormattedBook({
          storedFiles,
          manuscriptFiles,
          bookDetails,
          design,
        });

        if (!mounted) return;

        setFormatted(result);
        if (result.warning) setMessage(result.warning);
      } catch (err) {
        console.error('Formatting pipeline failed:', err);
        if (mounted) setMessage('Could not format the manuscript for preview.');
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storedFiles, manuscriptFiles, bookDetails, design?.trim, design?.typography, design?.layout]);

  const rules = formatted.rules;
  const trimLabel = rules?.trimSize?.label || '6" x 9"';
  const bodyFont = rules?.fonts?.body?.family?.split(',')[0]?.replace(/['"]/g, '') || '—';
  const headingFont = rules?.fonts?.heading?.family?.split(',')[0]?.replace(/['"]/g, '') || '—';
  const rulesSource = rules?.source === 'backend' ? 'Amazon KDP rules (live from backend)' : 'Amazon KDP rules (local defaults)';

  const handlePrint = () => {
    if (!formatted.html) return;
    printFormattedBook({
      html: formatted.html,
      css: formatted.css,
      title: bookDetails?.title || 'Formatted Book',
    });
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8">
      {/* Left: formatted book preview */}
      <div className="flex-1">
        <div className="mb-4 text-slate-500 text-sm flex items-center justify-between">
          <span>
            Live Preview — {trimLabel} Format
            {loading ? <span className="ml-2 text-slate-400">Formatting…</span> : null}
          </span>
          <button
            type="button"
            onClick={handlePrint}
            disabled={loading || !formatted.html}
            className={`text-sm px-3 py-1.5 rounded-md border ${
              loading || !formatted.html
                ? 'border-slate-200 text-slate-300 cursor-not-allowed'
                : 'border-blue-200 text-blue-600 hover:bg-blue-50'
            }`}
          >
            Print / Save as PDF
          </button>
        </div>

        {message ? (
          <div className="mb-4 border border-yellow-200 bg-yellow-50 rounded-xl p-4 text-sm text-yellow-800">
            {message}
          </div>
        ) : null}

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
          <div className="mb-3 text-xs text-slate-500 flex items-center justify-between">
            <div>
              Preview source:{' '}
              <span className="font-medium text-slate-700">
                {formatted.selectedFile?.name || 'No file uploaded'}
              </span>
            </div>
            <div>
              Stored files: <span className="font-medium text-slate-700">{storedFiles?.length || 0}</span>
            </div>
          </div>

          <div className="bg-white shadow-md rounded-xl overflow-hidden">
            <TinyMceBookViewer
              html={formatted.html}
              contentStyle={formatted.css}
              readOnly
              minHeight={640}
            />
          </div>
        </div>
      </div>

      {/* Right: design + formatting summary */}
      <div className="w-full lg:w-80">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <h3 className="text-lg font-semibold mb-4 text-slate-900">Your Design</h3>

          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-slate-500">Typography</dt>
              <dd className="font-medium text-slate-900 capitalize">{design?.typography || 'Hybrid'}</dd>
            </div>

            <div>
              <dt className="text-slate-500">Layout</dt>
              <dd className="font-medium text-slate-900 capitalize">{design?.layout || 'Standard'}</dd>
            </div>

            <div>
              <dt className="text-slate-500">Trim</dt>
              <dd className="font-medium text-slate-900">{trimLabel}</dd>
            </div>

            <div>
              <dt className="text-slate-500">Body Font</dt>
              <dd className="font-medium text-slate-900">{bodyFont}</dd>
            </div>

            <div>
              <dt className="text-slate-500">Heading Font</dt>
              <dd className="font-medium text-slate-900">{headingFont}</dd>
            </div>

            {rules?.margins ? (
              <div>
                <dt className="text-slate-500">Margins (in)</dt>
                <dd className="font-medium text-slate-900">
                  T {rules.margins.topIn} · B {rules.margins.bottomIn} · In {rules.margins.insideIn} · Out {rules.margins.outsideIn}
                </dd>
                <dd className="text-xs text-slate-500 mt-0.5">
                  Gutter margin set for KDP's {rules.margins.pageCountTier || '24–150 pages'} tier
                  {formatted.pageCountEstimate ? ` (~${formatted.pageCountEstimate} estimated pages)` : ''}.
                </dd>
              </div>
            ) : null}
          </dl>

          <p className="mt-4 text-xs text-slate-500">{rulesSource}</p>

          <p className="mt-4 text-xs text-slate-500">
            Tip: go back to the Design step to change typography, layout, or trim — this preview updates automatically.
          </p>
        </div>

        {(formatted.imageWarnings?.length > 0 || formatted.ruleWarnings?.length > 0) ? (
          <div className="mt-4 bg-white rounded-2xl shadow-sm border border-amber-200 p-6">
            <h3 className="text-sm font-semibold mb-3 text-amber-800">Formatting Warnings</h3>
            <ul className="space-y-2 text-xs text-amber-800 list-disc list-inside">
              {formatted.ruleWarnings?.map((w, i) => <li key={`rule-${i}`}>{w}</li>)}
              {formatted.imageWarnings?.map((w, i) => <li key={`img-${i}`}>{w.message}</li>)}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
