// mm/src/api/refresh.js
import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_BASE_URL || 'https://manuscriptmagic.fowkes.xyz/services';

const ACCESS_KEY = 'mm_accessToken';
const REFRESH_KEY = 'mm_refreshToken';

/**
 * Refresh access token when you get a 401.
 * requires: refreshToken
 * returns: success message, accessToken, refreshToken
 */
export async function refreshTokens(refreshToken) {
  const rt = String(refreshToken || localStorage.getItem(REFRESH_KEY) || '').trim();
  if (!rt) {
    throw new Error('No refresh token available.');
  }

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

  localStorage.setItem(ACCESS_KEY, nextAccess);
  localStorage.setItem(REFRESH_KEY, nextRefresh);

  return data;
}

/**
 * Optional helper:
 * Run an async request function; if it throws 401, refresh and retry once.
 *
 * Usage:
 *   const resp = await withAuthRetry(() => listDocuments());
 */
export async function withAuthRetry(requestFn) {
  try {
    return await requestFn();
  } catch (err) {
    const status = err?.response?.status;
    if (status !== 401) throw err;

    await refreshTokens();
    return await requestFn();
  }
}
