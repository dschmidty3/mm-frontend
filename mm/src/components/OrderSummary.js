// mm/src/components/orderSummary.js
// Read-only summary card displayed in CompleteOrderStep showing book title, author, format, and total.
// Receives data from WorkflowContext via CompleteOrderStep — does not read context directly.
import React, { useMemo } from 'react';

// Renders: Book Title, Author (assembled from prefix + names + suffix), Format string, and Total price.
// Props: bookTitle, details (author name parts), design (typography/layout/trim), packageId, packagePrices.
export default function OrderSummary({
  bookTitle = '',
  details,
  design,
  packageId = 'standard',
  packagePrices = {},
}) {
  // Resolve the package price from the lookup table; defaults to 0 if packageId is not found
  const total = useMemo(() => {
    const n = packagePrices?.[packageId];
    return Number.isFinite(n) ? n : 0;
  }, [packageId, packagePrices]);

  // Assemble the full author display name: "Dr. Jane A. Smith Jr."
  const authorName = useMemo(() => {
    const first = (details?.firstName || '').trim();
    const last = (details?.lastName || '').trim();
    const prefix = (details?.prefix || '').trim();
    const suffix = (details?.suffix || '').trim();

    const core = [first, last].filter(Boolean).join(' ');
    const withPrefix = prefix ? `${prefix} ${core}`.trim() : core;
    const withSuffix = suffix ? `${withPrefix} ${suffix}`.trim() : withPrefix;

    return withSuffix || '—';
  }, [details]);

  // Compose a single-line format string for display: e.g. "6x9 • hybrid • standard"
  const formatLine = useMemo(() => {
    const trim = design?.trim ? String(design.trim) : '—';
    const typo = design?.typography ? String(design.typography) : '—';
    const layout = design?.layout ? String(design.layout) : '—';
    return `${trim} • ${typo} • ${layout}`;
  }, [design]);

  return (
    <div className="border rounded-xl p-6 bg-white">
      <h2 className="text-2xl font-semibold text-slate-900">Order Summary</h2>

      <div className="mt-6 space-y-3 text-sm">
        <div className="flex items-center justify-between">
          <div className="text-slate-600">Book Title:</div>
          <div className="text-slate-900 font-medium">{bookTitle || '—'}</div>
        </div>

        <div className="flex items-center justify-between">
          <div className="text-slate-600">Author:</div>
          <div className="text-slate-900 font-medium">{authorName}</div>
        </div>

        <div className="flex items-center justify-between">
          <div className="text-slate-600">Format:</div>
          <div className="text-slate-900 font-medium">{formatLine}</div>
        </div>
      </div>

      <div className="mt-6 border-t pt-4 flex items-center justify-between">
        <div className="text-slate-900 font-semibold">Total:</div>
        <div className="text-slate-900 font-extrabold text-lg">${total}</div>
      </div>
    </div>
  );
}

