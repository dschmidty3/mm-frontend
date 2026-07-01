// mm/src/api/checkout.js
// Creates a Stripe checkout session on the backend.
// Called by CompleteOrderStep.startCheckout() after all files are uploaded.
import axios from 'axios';

// Empty string when no env variable is set — triggers the dev mock path
const API_BASE = process.env.REACT_APP_API_BASE_URL || '';

// Sends checkout payload to the backend; returns an object with { data: { checkoutUrl } }.
// In dev (no API_BASE), simulates a 450ms delay and returns a mock checkoutUrl pointing to successUrl.
// In production, POSTs to /checkout and expects { checkoutUrl } in the response body.
export const createCheckoutSession = (payload) => {
  // DEV MOCK: no backend configured
  if (!API_BASE) {
    return new Promise((resolve) => {
      setTimeout(() => {
        const origin =
          typeof window !== 'undefined' && window.location && window.location.origin
            ? window.location.origin
            : '';

        resolve({
          data: {
            mock: true,
            sessionId: `mock_${Date.now()}`,
            // Simulate a backend that returns checkoutUrl
            checkoutUrl: payload?.successUrl
              ? `${origin}${payload.successUrl.replace(origin, '')}?mockSession=1`
              : `${origin}/workflow/payment/success?mockSession=1`,
            received: payload,
          },
        });
      }, 450);
    });
  }

  // REAL request
  const url = `${API_BASE}/checkout`;
  return axios.post(url, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
};

