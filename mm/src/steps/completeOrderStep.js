// mm/src/steps/completeOrderStep.js
// Step 5 (final): package selection, order summary, and Stripe checkout.
// Uploads all IndexedDB files to the backend, then redirects to the Stripe checkout URL.
// Rendered inside WorkflowContainer via WorkflowPage at /workflow/order.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkflow } from '../store/workflowContext';

import PackageSelector from '../components/packageSelector';
import OrderSummary from '../components/orderSummary';
import PaymentDelivery from '../components/paymentDelivery';

import { isSignedIn, getUserEmail } from '../utils/auth';
import { getPendingCheckout, clearPendingCheckout } from '../utils/pendingCheckout';
import { loadWorkflowFiles } from '../utils/fileStore';
import { uploadDocuments } from '../api/uploadDocuments';
import { createCheckoutSession } from '../api/checkout';
import { buildFormattedBook } from '../utils/buildFormattedBook';
import { printFormattedBook, requestBackendConversion, downloadFormattedHtml } from '../utils/exportBook';

// Package price lookup — mirrors the PACKAGES array in packageSelector.js
const PACKAGE_PRICES = {
  basic: 49,
  standard: 99,
  premium: 199,
};

// Returns window.location.origin safely in both browser and SSR environments
function getOriginSafe() {
  if (typeof window === 'undefined') return '';
  return window.location.origin || '';
}

// Convert any value to a finite number or return fallback — avoids NaN in price calculations
function safeNumber(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

// Format a byte count into a human-readable string (B, KB, MB, GB)
function formatBytes(bytes) {
  const n = Number(bytes || 0);
  if (!n) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}

export default function CompleteOrderStep() {
  const nav = useNavigate();
  const { manuscriptFiles, bookDetails, details, design, order, setOrder, resetWorkflow, wasSessionStale } = useWorkflow();
  // options not needed here — IDs are already stored in bookDetails/details state

  const signedIn = isSignedIn();
  const bookTitle = bookDetails?.title || '';
  const pkgId = (order?.packageId || 'standard').trim() || 'standard';
  const total = safeNumber(PACKAGE_PRICES[pkgId], 0);

  const [busy, setBusy] = useState(false);
  const [busyMsg, setBusyMsg] = useState('');
  const [error, setError] = useState('');
  const [storedFiles, setStoredFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(true);

  // Ref flag prevents the pending-checkout resume from running twice under React strict mode
  const resumeRanRef = useRef(false);

  // On mount: load IndexedDB files to preview them and gate the Pay button until files are present.
  // If the provider just detected an idle-expired session, its IndexedDB
  // clear may still be in flight — skip this read entirely rather than risk
  // showing (and letting the user pay against) blobs that are being deleted.
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setFilesLoading(true);
        if (wasSessionStale) {
          if (mounted) setStoredFiles([]);
          return;
        }
        const files = await loadWorkflowFiles();
        if (mounted) setStoredFiles(files || []);
      } catch (e) {
        if (mounted) setStoredFiles([]);
      } finally {
        if (mounted) setFilesLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pre-fill the delivery email from the logged-in user's account email if the field is still empty
  useEffect(() => {
    if (!signedIn) return;
    if ((order?.deliveryEmail || '').trim()) return;

    const em = (typeof getUserEmail === 'function' ? getUserEmail() : '') || '';
    if (em) setOrder((p) => ({ ...p, deliveryEmail: em }));
  }, [signedIn, order?.deliveryEmail, setOrder]);

  // Build the full checkout payload object from context state — memoized so PaymentDelivery
  // receives a stable function reference and doesn't re-run on unrelated renders
  const checkoutPayload = useMemo(() => {
    return () => ({
      bookTitle: bookDetails?.title || '',
      authorName: bookDetails?.author || '',
      author: {
        prefix: details?.prefix || '',
        firstName: details?.firstName || '',
        middleName: details?.middleName || '',
        lastName: details?.lastName || '',
        suffix: details?.suffix || '',
      },
      targetAudience: {
        ageRanges: details?.ageRanges || [],
        demographics: details?.demographics || [],
      },
      publishing: {
        distributionChannels: details?.distributionChannels || [],
        publishingTimeline: details?.publishingTimeline || '',
        authorExperienceLevel: details?.authorExperienceLevel || '',
      },
      additional: {
        marketPositioning: details?.marketPositioning || '',
        seriesInformation: details?.seriesInformation || '',
        brandingPreferences: details?.brandingPreferences || '',
        marketingObjectives: details?.marketingObjectives || '',
      },
      design: {
        typography: design?.typography || '',
        layout: design?.layout || '',
        trim: design?.trim || '',
      },
    });
  }, [bookDetails, details, design]);

  // Re-reads IndexedDB to refresh the file preview list without a full page reload
  async function refreshStoredFiles() {
    const files = await loadWorkflowFiles();
    setStoredFiles(files || []);
  }

// Reads all blobs from IndexedDB and uploads each one to the backend with metadata.
// For multi-select arrays (ageRanges, demographics, channels) only the first ID is sent
// because the backend currently accepts a single scalar per field.
async function uploadWorkflowFilesToBackend() {
    const files = await loadWorkflowFiles(); // [{ id, file, name, tag, ... }]

    if (!files || files.length === 0) {
      console.warn('No files found in IndexedDB at checkout.');
      throw new Error('No stored files found. Please go back to Upload and add your manuscript files.');
    }

    console.log(`Starting backend upload — ${files.length} file(s)`);

    for (let i = 0; i < files.length; i++) {
      const item = files[i];

      if (!item?.file) {
        console.error('Missing File blob for:', item?.name);
        throw new Error(`A stored file is missing its File blob (${item?.name || item?.id}). Please re-upload.`);
      }

      // Build the metadata payload for this file.
      // All *OptionId values are DB IDs stored in context (not display names).
      // For multi-select arrays (ageRanges, demographics, distributionChannels)
      // the backend currently expects a single ID — we send the primary selection.
      const fields = {
        tagOptionId:          item.tag || '',
        categoryOptionId:     bookDetails?.category    || '',
        subcategoryOptionId:  bookDetails?.subcategory || '',
        ageOptionId:          (details?.ageRanges              || [])[0] || '',
        demographicOptionId:  (details?.demographics           || [])[0] || '',
        channelOptionId:      (details?.distributionChannels   || [])[0] || '',
        experienceOptionId:   details?.authorExperienceLevel   || '',
        authorPrefix:         details?.prefix      || '',
        authorFirstName:      details?.firstName   || '',
        authorMiddleName:     details?.middleName  || '',
        authorLastName:       details?.lastName    || '',
        authorSuffix:         details?.suffix      || '',
        subtitle:             details?.subtitle    || '',
        description:          details?.description || '',
        primaryLanguage:      details?.primaryLanguage || '',
      };

      console.log(`Uploading file ${i + 1}/${files.length}:`, { name: item.name, size: item.size, fields });

      const response = await uploadDocuments(item.file, undefined, fields);

      if (!response.success) {
        const errMsg = typeof response.error === 'object'
          ? JSON.stringify(response.error)
          : (response.error || `HTTP ${response.status ?? 'unknown'}`);
        throw new Error(`Upload failed for "${item.name}": ${errMsg}`);
      }

      console.log('Upload successful:', { file: item.name, data: response.data });
    }

    console.log('All files uploaded successfully.');
  }


  // Main checkout flow: upload files → create Stripe session → redirect.
  // Sets busy state with status messages so the user sees feedback during each async phase.
  async function startCheckout({ packageId, amount, deliveryEmail, payload }) {
    setError('');
    setBusy(true);

    try {
      setBusyMsg('Uploading your documents…');
      await uploadWorkflowFilesToBackend();

      setBusyMsg('Preparing secure checkout…');
      const origin = getOriginSafe();
      if (!origin) throw new Error('Unable to determine site origin. Please refresh and try again.');

      const resp = await createCheckoutSession({
        ...(payload || {}),
        packageId,
        amount,
        deliveryEmail,
        successUrl: `${origin}/workflow/payment/success`,
        cancelUrl: `${origin}/workflow/order`,
      });

      const checkoutUrl = resp?.data?.checkoutUrl;
      if (!checkoutUrl) throw new Error('Checkout failed: backend did not return checkoutUrl.');

      clearPendingCheckout();
      // NOTE: files are intentionally kept in IndexedDB here (not cleared) —
      // the paid "Download" view below needs them to re-run the same
      // formatting pipeline used in PreviewStep. They're cleared once the
      // user actually downloads their formatted files (see handleDownloadPdf).

      window.location.assign(checkoutUrl);
    } finally {
      setBusy(false);
      setBusyMsg('');
    }
  }

  // If the user had to register mid-flow, check for a pending checkout in localStorage and resume it.
  // Runs once after sign-in is detected; resumeRanRef prevents double-execution.
  useEffect(() => {
    const run = async () => {
      if (!signedIn) return;
      if (resumeRanRef.current) return;

      const pending = getPendingCheckout();
      if (!pending) return;

      resumeRanRef.current = true;

      if (pending.deliveryEmail && pending.deliveryEmail !== order?.deliveryEmail) {
        setOrder((p) => ({ ...p, deliveryEmail: pending.deliveryEmail }));
      }

      try {
        // ensure preview is accurate
        await refreshStoredFiles();

        await startCheckout({
          packageId: pending.packageId,
          amount: pending.amount,
          deliveryEmail: pending.deliveryEmail,
          payload: pending.payload || {},
        });
      } catch (e) {
        console.error(e);
        setError(e?.message || 'Could not resume checkout.');
        resumeRanRef.current = false;
      }
    };

    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  const isPaid = order?.paymentStatus === 'paid';
  const payDisabled = busy || filesLoading || (storedFiles?.length || 0) === 0;

  // ---------- Final download: runs the SAME formatting pipeline PreviewStep used ----------
  const [downloadBusy, setDownloadBusy] = useState('');
  const [downloadError, setDownloadError] = useState('');

  async function runFormattingPipeline() {
    const files = storedFiles?.length ? storedFiles : await loadWorkflowFiles();
    return buildFormattedBook({
      storedFiles: files,
      manuscriptFiles,
      bookDetails,
      design,
    });
  }

  async function handleDownloadPdf() {
    setDownloadError('');
    setDownloadBusy('pdf');
    try {
      const { html, css, warning } = await runFormattingPipeline();
      if (warning && !html) throw new Error(warning);

      await printFormattedBook({ html, css, title: bookTitle || 'Formatted Book' });
      // NOTE: the source manuscript is deliberately NOT cleared here — the
      // user may still want to download the EPUB too, which needs the same
      // stored file. Everything is cleared together via handleStartNewBook
      // once the user is actually done with this order.
    } catch (e) {
      console.error(e);
      setDownloadError(e?.message || 'Could not generate the print-ready PDF.');
    } finally {
      setDownloadBusy('');
    }
  }

  async function handleDownloadEpub() {
    setDownloadError('');
    setDownloadBusy('epub');
    try {
      const { html, css, rules, warning } = await runFormattingPipeline();
      if (warning && !html) throw new Error(warning);

      const blob = await requestBackendConversion({ html, css, rules, format: 'epub' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(bookTitle || 'book').replace(/[^a-z0-9-_]+/gi, '_')}.epub`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      console.warn('EPUB backend conversion unavailable, falling back to formatted HTML:', e?.message || e);
      // Backend EPUB rendering isn't wired up yet — fall back to the same
      // formatted HTML the PDF path uses so the user still gets something usable.
      try {
        const { html, css } = await runFormattingPipeline();
        downloadFormattedHtml({ html, css, title: bookTitle || 'Formatted Book' });
      } catch (fallbackErr) {
        setDownloadError(fallbackErr?.message || 'Could not generate the eBook package.');
      }
    } finally {
      setDownloadBusy('');
    }
  }

  // Clears the whole workflow (files + all state) and routes to a fresh
  // Upload step — the explicit "I'm done with this book" action.
  async function handleStartNewBook() {
    await resetWorkflow();
    nav('/workflow/start');
  }

  // ---------- PAID VIEW ----------
  if (isPaid) {
    return (
      <div className="text-center bg-white border border-slate-200 rounded-xl p-8">
        <h2 className="text-2xl font-semibold text-slate-900 mb-2">Order Complete ✅</h2>
        <p className="text-slate-600">Thanks! Your payment was received. Download your formatted files below.</p>

        {downloadError ? (
          <div className="mt-4 border border-red-200 bg-red-50 rounded-xl p-4 text-sm text-red-700 text-left">
            {downloadError}
          </div>
        ) : null}

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
          <div className="border rounded-lg p-5">
            <div className="font-semibold text-slate-900">Print-ready PDF</div>
            <div className="text-sm text-slate-600 mt-1">Trim size + margins + typography applied</div>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={!!downloadBusy}
              className="mt-4 px-4 py-2 rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {downloadBusy === 'pdf' ? 'Preparing…' : 'Download PDF'}
            </button>
          </div>

          <div className="border rounded-lg p-5">
            <div className="font-semibold text-slate-900">eBook Package</div>
            <div className="text-sm text-slate-600 mt-1">EPUB + cover assets</div>
            <button
              type="button"
              onClick={handleDownloadEpub}
              disabled={!!downloadBusy}
              className="mt-4 px-4 py-2 rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {downloadBusy === 'epub' ? 'Preparing…' : 'Download EPUB'}
            </button>
          </div>
        </div>

        <div className="mt-8 text-xs text-slate-500">
          Package: <span className="font-semibold">{pkgId}</span> • Total Paid:{' '}
          <span className="font-semibold">${total}</span>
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

  // ---------- NOT PAID VIEW ----------
  return (
    <div className="space-y-6">
      {busy ? (
        <div className="border rounded-xl p-6 bg-white">
          <div className="text-slate-900 font-semibold">{busyMsg || 'Processing…'}</div>
          <div className="text-slate-600 text-sm mt-1">Please don’t refresh while we prepare your order.</div>
          <div className="mt-4 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div className="h-2 w-1/2 bg-blue-600 animate-pulse" />
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="border border-red-200 bg-red-50 rounded-xl p-4 text-sm text-red-700">{error}</div>
      ) : null}

      {/* Files preview (what will be uploaded at checkout) */}
      <div className="border rounded-xl p-6 bg-white">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Files to Upload</h3>
            <p className="text-sm text-slate-500">These will be uploaded before you’re sent to Stripe.</p>
          </div>

          <button
            type="button"
            onClick={refreshStoredFiles}
            className="px-4 py-2 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            disabled={busy}
          >
            Refresh
          </button>
        </div>

        <div className="mt-4">
          {filesLoading ? (
            <div className="text-slate-500">Loading files…</div>
          ) : storedFiles.length === 0 ? (
            <div className="text-slate-600">
              No files found. Go back to the Upload step and add your manuscript files before paying.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {storedFiles.map((f) => (
                <div key={f.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 truncate">{f.name}</div>
                    <div className="text-xs text-slate-500">
                      <span className="mr-3">Tag: {f.tag || '—'}</span>
                      <span className="mr-3">Size: {formatBytes(f.size)}</span>
                    </div>
                  </div>
                  <div className="text-xs text-slate-400">Ready</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="border rounded-xl p-6 bg-white">
        <PackageSelector value={pkgId} onChange={(nextId) => setOrder((prev) => ({ ...prev, packageId: nextId }))} />
      </div>

      <OrderSummary
        bookTitle={bookTitle}
        details={details}
        design={design}
        packageId={pkgId}
        packagePrices={PACKAGE_PRICES}
      />

      <PaymentDelivery
        packageId={pkgId}
        packagePrices={PACKAGE_PRICES}
        email={order?.deliveryEmail || ''}
        onEmailChange={(val) => setOrder((prev) => ({ ...prev, deliveryEmail: val }))}
        checkoutPayload={checkoutPayload}
        onPay={startCheckout}
        disabled={payDisabled}
      />

      <div className="text-xs text-slate-500 text-center">
        Total shown: <span className="font-semibold">${total}</span>
      </div>
    </div>
  );
}
