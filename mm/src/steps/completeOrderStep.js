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

  const checkoutPayload = useMemo(() => {
    return () => ({
      // Book + workflow context data to send to backend
      bookTitle: bookDetails?.title || '',
      authorName: bookDetails?.author || '',

      // Details page values (backend can store as metadata)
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

  return (
    <div className="space-y-6">
      {/* Package selector */}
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

      {/* Order summary */}
      <OrderSummary
        bookTitle={bookTitle}
        details={details}
        design={design}
        packageId={pkgId}
        packagePrices={PACKAGE_PRICES}
      />

      {/* Payment & Delivery */}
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

      {/* Small helper footer (optional) */}
      <div className="text-xs text-slate-500 text-center">
        Total shown: <span className="font-semibold">${total}</span>
      </div>
    </div>
  );
}
