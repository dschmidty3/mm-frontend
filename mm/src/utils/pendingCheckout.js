// mm/src/utils/pendingCheckout.js
// Persists a checkout snapshot so the user can register mid-flow and resume automatically.
// Written by PaymentDelivery before redirecting to /register; read by CompleteOrderStep and RegisterPage.

// versioned key prevents collisions if the payload shape changes in a future release
const KEY = 'mm_pendingCheckout_v1';

// Saves the checkout payload (packageId, amount, deliveryEmail, full order payload) to localStorage.
export function setPendingCheckout(payload) {
  localStorage.setItem(KEY, JSON.stringify(payload || {}));
}

// Returns the pending checkout object, or null if absent or corrupt.
// Shape: { packageId, amount, deliveryEmail, payload, createdAt }
export function getPendingCheckout() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object') return null;
    return obj;
  } catch {
    return null;
  }
}

// Clears the pending checkout after a successful payment or intentional cancel
export function clearPendingCheckout() {
  localStorage.removeItem(KEY);
}