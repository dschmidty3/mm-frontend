// mm/src/api/refresh.js
// Token refresh logic and auth-retry wrapper used by all authenticated API calls.
// Imported by auth.js, uploadDocuments.js, listDocuments.js, and tokenStore.js.
import axios from 'axios';

const API_BASE =
  process.env.REACT_APP_API_BASE_URL || 'https://manuscriptmagic.ai/services';

// localStorage keys must stay in sync with auth.js — both files manage the same keys
const ACCESS_KEY = 'mm_accessToken';
const REFRESH_KEY = 'mm_refreshToken';
const ACCESS_CREATED_KEY = 'mm_accessTokenCreatedAt';

/**
 * Refresh access token when expired/stale or after a 401.
 * requires: refreshToken
 * returns: { accessToken, refreshToken, ... }
 */
export async function refreshTokens(refreshToken) {
  const rt = String(refreshToken || localStorage.getItem(REFRESH_KEY) || '').trim();
  if (!rt) throw new Error('No refresh token available.');

  const url = `${API_BASE}/refresh.php`;

  const resp = await axios.post(
    url,
    { refreshToken: rt },
    { headers: { 'Content-Type': 'application/json' } }
  );

  const data = resp?.data || {};
  const nextAccess = data.accessToken || data.AccessToken || '';
  const nextRefresh = data.refreshToken || data.RenewalToken || '';

  if (!nextAccess || !nextRefresh) {
    throw new Error('Refresh failed: backend did not return new tokens.');
  }

  // Write new tokens to localStorage and reset the creation timestamp for staleness tracking
  localStorage.setItem(ACCESS_KEY, String(nextAccess));
  localStorage.setItem(REFRESH_KEY, String(nextRefresh));
  localStorage.setItem(ACCESS_CREATED_KEY, Date.now().toString());

  // Return full response data so callers can extract additional fields if needed
  return data;
}

/**
 * Run an async request function; if it throws 401, refresh and retry once.
 *
 * IMPORTANT:
 * request MUST fetch the token INSIDE the function,
 * so the retry uses the new token.
 */
// Higher-order function that retries a request exactly once after refreshing tokens on a 401.
// requestFn MUST re-fetch the token from localStorage inside itself so the retry uses the new one.
// Used by uploadDocuments.js and listDocuments.js to wrap authenticated axios calls.
export async function withAuthRetry(requestFn) {
  try {
    return await requestFn();
  } catch (err) {
    const status = err?.response?.status;
    // Only intercept 401 Unauthorized — all other errors propagate immediately
    if (status !== 401) throw err;

    await refreshTokens();
    return await requestFn();
  }
}
