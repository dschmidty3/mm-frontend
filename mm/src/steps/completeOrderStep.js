// mm/src/steps/completeOrderStep.js
import React, { useMemo } from 'react';
import { useWorkflow } from '../store/workflowContext';

import PackageSelector from '../components/packageSelector.js';
import OrderSummary from '../components/orderSummary.js';
import PaymentDelivery from '../components/paymentDelivery.js';

const PACKAGE_PRICES = {
  basic: 49,
  standard: 99,
  premium: 199,
};

export default function CompleteOrderStep() {
  const { bookDetails, details, design, order, setOrder } = useWorkflow();

  const bookTitle = bookDetails?.title || '';
  const pkgId = order?.packageId || 'standard';
  const total = PACKAGE_PRICES[pkgId] ?? 0;

  const isPaid = order?.paymentStatus === 'paid';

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

  // ---------- PAID VIEW (downloads) ----------
  if (isPaid) {
    return (
      <div className="text-center bg-white border border-slate-200 rounded-xl p-8">
        <h2 className="text-2xl font-semibold text-slate-900 mb-2">Order Complete ✅</h2>
        <p className="text-slate-600">
          Thanks! Your payment was received. Download your formatted files below.
        </p>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
          <div className="border rounded-lg p-5">
            <div className="font-semibold text-slate-900">Print-ready PDF</div>
            <div className="text-sm text-slate-600 mt-1">
              Trim size + margins + typography applied
            </div>
            <button
              type="button"
              className="mt-4 px-4 py-2 rounded-md bg-blue-600 text-white hover:bg-blue-700"
            >
              Download PDF
            </button>
          </div>

          <div className="border rounded-lg p-5">
            <div className="font-semibold text-slate-900">eBook Package</div>
            <div className="text-sm text-slate-600 mt-1">EPUB + cover assets</div>
            <button
              type="button"
              className="mt-4 px-4 py-2 rounded-md bg-blue-600 text-white hover:bg-blue-700"
            >
              Download EPUB
            </button>
          </div>
        </div>

        <div className="mt-8 text-xs text-slate-500">
          Package: <span className="font-semibold">{pkgId}</span> • Total Paid:{' '}
          <span className="font-semibold">${total}</span>
        </div>

        {/* Optional: allow user to "start another book" */}
        <button
          type="button"
          onClick={() => {
            // optional reset: keep minimal so you don't lose other progress unexpectedly
            setOrder((p) => ({ ...p, paymentStatus: 'idle' }));
          }}
          className="mt-6 px-5 py-2 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
        >
          Start another order
        </button>
      </div>
    );
  }

  // ---------- NOT PAID VIEW (order/payment) ----------
  return (
    <div className="space-y-6">
      <div className="border rounded-xl p-6 bg-white">
        <PackageSelector
          value={pkgId}
          onChange={(nextId) =>
            setOrder((prev) => ({
              ...prev,
              packageId: nextId,
            }))
          }
        />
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
        onEmailChange={(val) =>
          setOrder((prev) => ({
            ...prev,
            deliveryEmail: val,
          }))
        }
        checkoutPayload={checkoutPayload}
      />

      <div className="text-xs text-slate-500 text-center">
        Total shown: <span className="font-semibold">${total}</span>
      </div>
    </div>
  );
}
